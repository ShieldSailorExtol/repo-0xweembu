// Bridge between the mini-app and the Telegram bot backend.
// Fire-and-forget: posts game events (case wins, subscriptions, big slot wins,
// inventory changes) to the backend, which relays a Telegram message to the user
// and keeps server-side state in sync. All failures are swallowed so gameplay is
// never blocked when running outside Telegram or without a backend.

export type BotEvent =
  | 'case_win'
  | 'subscription'
  | 'slot_win'
  | 'inventory_sync'
  | 'crash_cashout'
  | 'task_reward'
  | 'withdraw_request';

interface TelegramLike {
  initData?: string;
  initDataUnsafe?: { user?: { id?: number } };
  HapticFeedback?: { notificationOccurred?: (t: 'error' | 'success' | 'warning') => void };
}

function tg(): TelegramLike | undefined {
  return (window as unknown as { Telegram?: { WebApp?: TelegramLike } }).Telegram?.WebApp;
}

export function telegramUserId(): number | null {
  const id = tg()?.initDataUnsafe?.user?.id;
  return typeof id === 'number' ? id : null;
}

export function notifyBot(event: BotEvent, payload: Record<string, unknown>): void {
  const t = tg();
  // Haptic feedback for nice wins when inside Telegram.
  if ((event === 'case_win' || event === 'slot_win') && t?.HapticFeedback?.notificationOccurred) {
    try { t.HapticFeedback.notificationOccurred('success'); } catch { /* ignore */ }
  }

  const body = JSON.stringify({
    event,
    payload,
    initData: t?.initData || '',
    userId: telegramUserId(),
    at: Date.now(),
  });

  try {
    fetch('/api/bot-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => { /* offline / no backend: ignore */ });
  } catch { /* ignore */ }
}
