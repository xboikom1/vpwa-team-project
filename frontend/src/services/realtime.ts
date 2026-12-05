import { getToken } from '@/services/api';
import { type ServerInvitation, toInvitation } from '@/services/channel-api';
import type {
  ChannelRemovalReason,
  Message,
  PendingInvitation,
  PresenceStatus,
} from '@/types/types';

type RealtimeEvent =
  | { type: 'message.created'; message: Message }
  | { type: 'invitation.created'; invitation: ServerInvitation }
  | { type: 'channel.removed'; channelName: string; reason: ChannelRemovalReason }
  | { type: 'members.changed'; channelName: string }
  | { type: 'user.status'; nickName: string; status: PresenceStatus }
  | { type: 'typing'; channelName: string; nickName: string; text: string };

export interface RealtimeHandlers {
  onMessage: (message: Message) => void;
  onInvitation: (invitation: PendingInvitation) => void;
  onChannelRemoved: (channelName: string, reason: ChannelRemovalReason) => void;
  onMembersChanged: (channelName: string) => void;
  onStatus: (nickName: string, presence: PresenceStatus) => void;
  onTyping: (channelName: string, nickName: string, text: string) => void;
  onReconnect: () => void;
}

let socket: WebSocket | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let heartbeatInterval: ReturnType<typeof setInterval> | null = null;
let shouldReconnect = false;

export function connectRealtime(nickName: string, handlers: RealtimeHandlers): void {
  disconnectRealtime();

  shouldReconnect = true;
  let connectedBefore = false;
  let retryDelay = 1000;

  const openSocket = () => {
    const token = getToken();
    if (token === null || !shouldReconnect) return;

    const url = new URL(import.meta.env.API_URL);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    url.pathname = '/ws';
    url.search = '';

    const currentSocket = new WebSocket(url, ['chatflow', `auth.${token}`]);
    socket = currentSocket;

    currentSocket.addEventListener('open', () => {
      if (socket !== currentSocket || !shouldReconnect) {
        currentSocket.close();
        return;
      }

      retryDelay = 1000;
      if (connectedBefore) handlers.onReconnect();
      connectedBefore = true;
      heartbeatInterval = setInterval(() => {
        if (currentSocket.readyState === WebSocket.OPEN) currentSocket.send('ping');
      }, 30000);
    });

    currentSocket.addEventListener('message', (messageEvent) => {
      if (socket !== currentSocket || !shouldReconnect) return;
      if (messageEvent.data === 'pong') return;

      let event: RealtimeEvent;
      try {
        event = JSON.parse(messageEvent.data as string) as RealtimeEvent;
      } catch (error) {
        console.error('Received an invalid realtime event', error);
        return;
      }

      switch (event.type) {
        case 'message.created':
          handlers.onMessage(event.message);
          break;
        case 'invitation.created':
          handlers.onInvitation(toInvitation(event.invitation, nickName));
          break;
        case 'channel.removed':
          handlers.onChannelRemoved(event.channelName, event.reason);
          break;
        case 'members.changed':
          handlers.onMembersChanged(event.channelName);
          break;
        case 'user.status':
          handlers.onStatus(event.nickName, event.status);
          break;
        case 'typing':
          handlers.onTyping(event.channelName, event.nickName, event.text);
          break;
      }
    });

    currentSocket.addEventListener('close', () => {
      if (socket !== currentSocket) return;
      socket = null;
      if (heartbeatInterval !== null) clearInterval(heartbeatInterval);
      heartbeatInterval = null;
      if (!shouldReconnect) return;

      reconnectTimeout = setTimeout(() => {
        reconnectTimeout = null;
        openSocket();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    });
  };

  openSocket();
}

export function disconnectRealtime(): void {
  shouldReconnect = false;
  if (reconnectTimeout !== null) clearTimeout(reconnectTimeout);
  if (heartbeatInterval !== null) clearInterval(heartbeatInterval);
  reconnectTimeout = null;
  heartbeatInterval = null;
  socket?.close();
  socket = null;
}
