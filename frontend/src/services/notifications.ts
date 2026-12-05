import { AppVisibility, Notify } from 'quasar';

import { useAuthStore } from '@/stores/auth-store';
import type { Message } from '@/types/types';
import { isMentioned } from '@/utils/format';

const PREVIEW_LENGTH = 80;

function isSupported(): boolean {
  return 'Notification' in window;
}

function preview(text: string): string {
  const characters = Array.from(text);
  if (characters.length <= PREVIEW_LENGTH) return text;
  return `${characters.slice(0, PREVIEW_LENGTH).join('')}…`;
}

function wantsNotification(message: Message): boolean {
  const auth = useAuthStore();
  const me = auth.profile?.nickName;

  if (me === undefined || message.author === me) return false;
  if (auth.presence !== 'online') return false;
  if (auth.notificationFilter === 'mentions' && !isMentioned(message.text, me)) return false;

  return true;
}

function showInApp(message: Message, onOpen: () => void): void {
  const me = useAuthStore().profile?.nickName;
  const mentioned = me !== undefined && isMentioned(message.text, me);

  Notify.create({
    type: mentioned ? 'warning' : 'info',
    message: mentioned
      ? `@${message.author} mentioned you in #${message.channelName}`
      : `@${message.author} in #${message.channelName}`,
    caption: preview(message.text),
    actions: [{ label: 'Open', color: 'white', handler: onOpen }],
  });
}

function showSystem(message: Message, onOpen: () => void): void {
  if (!isSupported() || Notification.permission !== 'granted') return;

  let notification: Notification;
  try {
    notification = new Notification(`@${message.author} in #${message.channelName}`, {
      body: preview(message.text),
    });
  } catch {
    return;
  }

  notification.onclick = () => {
    window.focus();
    onOpen();
    notification.close();
  };
}

export function requestPermission(): void {
  if (isSupported() && Notification.permission === 'default') {
    void Notification.requestPermission();
  }
}

/**
 * App hidden  -> system (browser) notification.
 * App visible -> in-app Quasar Notify, unless the user is already looking at that channel.
 */
export function notifyMessage(message: Message, viewing: boolean, onOpen: () => void): void {
  if (!wantsNotification(message)) return;

  if (AppVisibility.appVisible) {
    if (!viewing) showInApp(message, onOpen);
    return;
  }

  showSystem(message, onOpen);
}
