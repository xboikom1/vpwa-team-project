import type { RealtimeEvent } from '#services/realtime_service'
import { Secret } from '@adonisjs/core/helpers'
import type { Server as HttpServer } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'

const SOCKET_PATH = '/ws'
const AUTH_PROTOCOL_PREFIX = 'auth.'
const socketsByUser = new Map<string, Set<WebSocket>>()
const attachedServers = new WeakSet<HttpServer>()

function getProtocols(request: import('node:http').IncomingMessage): string[] {
  const header = request.headers['sec-websocket-protocol']
  const value = Array.isArray(header) ? header.join(',') : header
  return value?.split(',').map((protocol) => protocol.trim()) ?? []
}

function rejectUpgrade(socket: Duplex, status: number, message: string) {
  socket.write(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`)
  socket.destroy()
}

async function findUserForToken(value: string) {
  const { default: User } = await import('#models/user')
  const token = await User.accessTokens.verify(new Secret(value))
  if (!token) return null

  return User.find(token.tokenableId)
}

function removeSocket(nickName: string, socket: WebSocket) {
  const sockets = socketsByUser.get(nickName)
  if (!sockets) return

  sockets.delete(socket)
  if (sockets.size === 0) socketsByUser.delete(nickName)
}

export function attachWebSocketServer(httpServer: HttpServer) {
  if (attachedServers.has(httpServer)) return
  attachedServers.add(httpServer)

  const webSocketServer = new WebSocketServer({
    noServer: true,
    handleProtocols(protocols) {
      return protocols.has('chatflow') ? 'chatflow' : false
    },
  })

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    if (url.pathname !== SOCKET_PATH) {
      rejectUpgrade(socket, 404, 'Not Found')
      return
    }

    const authProtocol = getProtocols(request).find((protocol) =>
      protocol.startsWith(AUTH_PROTOCOL_PREFIX)
    )
    const tokenValue = authProtocol?.slice(AUTH_PROTOCOL_PREFIX.length)
    if (!tokenValue || !getProtocols(request).includes('chatflow')) {
      rejectUpgrade(socket, 401, 'Unauthorized')
      return
    }

    void findUserForToken(tokenValue)
      .then((user) => {
        if (!user) {
          rejectUpgrade(socket, 401, 'Unauthorized')
          return
        }

        webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
          const userSockets = socketsByUser.get(user.nickName) ?? new Set<WebSocket>()
          userSockets.add(webSocket)
          socketsByUser.set(user.nickName, userSockets)

          webSocket.on('message', (message) => {
            if (message.toString() === 'ping') {
              webSocket.send('pong')
              return
            }

            webSocket.close(1008, 'Unsupported message')
          })
          webSocket.on('close', () => removeSocket(user.nickName, webSocket))
          webSocket.on('error', () => removeSocket(user.nickName, webSocket))
        })
      })
      .catch((error: unknown) => {
        console.error('WebSocket authentication failed', error)
        rejectUpgrade(socket, 500, 'Internal Server Error')
      })
  })

  httpServer.on('close', () => {
    for (const socket of webSocketServer.clients) {
      socket.close(1001, 'Server shutting down')
    }
    webSocketServer.close()
  })
}

export function sendToUsers(nickNames: readonly string[], event: RealtimeEvent) {
  const payload = JSON.stringify(event)
  for (const nickName of nickNames) {
    for (const socket of socketsByUser.get(nickName) ?? []) {
      if (socket.readyState === WebSocket.OPEN) socket.send(payload)
    }
  }
}
