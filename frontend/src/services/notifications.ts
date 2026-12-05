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

function shouldNotifyMessage(message: Message): boolean {
  const auth = useAuthStore();
  const me = auth.profile?.nickName;

  if (me === undefined || message.author === me) return false;
  if (auth.presence !== 'online') return false;
  if (auth.notificationFilter === 'mentions' && !isMentioned(message.text, me)) return false;

  return true;
}

export function requestPermission(): void {
  if (isSupported() && Notification.permission === 'default') {
    void Notification.requestPermission();
  }
}

export function notifyMessage(message: Message, onOpen: () => void): void {
  if (AppVisibility.appVisible || !shouldNotifyMessage(message)) return;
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

export function notifyInAppMessage(message: Message, onOpen: () => void): void {
  if (!AppVisibility.appVisible || !shouldNotifyMessage(message)) return;

  Notify.create({
    type: 'info',
    message: `@${message.author} in #${message.channelName}`,
    caption: preview(message.text),
    position: 'top-right',
    timeout: 5000,
    actions: [{ label: 'Open', color: 'white', handler: onOpen }],
  });
}
