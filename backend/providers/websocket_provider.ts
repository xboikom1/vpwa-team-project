import { attachWebSocketServer } from '#services/websocket_service'
import type { ApplicationService } from '@adonisjs/core/types'

export default class WebSocketProvider {
  constructor(protected app: ApplicationService) {}

  async boot() {
    const emitter = await this.app.container.make('emitter')
    const server = await this.app.container.make('server')

    emitter.on('http:server_ready', () => {
      const httpServer = server.getNodeServer()
      if (!httpServer) throw new Error('HTTP server is unavailable for WebSocket setup')

      attachWebSocketServer(httpServer)
    })
  }
}
