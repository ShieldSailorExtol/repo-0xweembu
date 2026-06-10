import { trpc } from '@/providers/trpc';
import { Bell, Info, Trophy, Star, Zap, Gamepad2 } from 'lucide-react';

export function NotificationsPage() {
  const { data: notifications, isLoading } = trpc.notification.list.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const markRead = trpc.notification.markRead.useMutation();
  const markAllRead = trpc.notification.markAllRead.useMutation();
  const utils = trpc.useUtils();

  const handleMarkRead = async (id: number) => {
    await markRead.mutateAsync({ id });
    utils.notification.list.invalidate();
  };

  const handleMarkAllRead = async () => {
    await markAllRead.mutateAsync();
    utils.notification.list.invalidate();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <Star size={18} className="text-amber-400" />;
      case 'casino': return <Gamepad2 size={18} className="text-violet-400" />;
      case 'sport': return <Trophy size={18} className="text-blue-400" />;
      case 'task': return <Zap size={18} className="text-cyan-400" />;
      case 'warning': return <Zap size={18} className="text-red-400" />;
      default: return <Info size={18} className="text-slate-400" />;
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <div className="px-4 pt-4 pb-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gradient-primary flex items-center gap-2">
            <Bell size={24} /> Уведомления
          </h1>
          {notifications && notifications.some((n: any) => !n.read) && (
            <button onClick={handleMarkAllRead} className="text-xs text-cyan-400 btn-press">Прочитать всё</button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-violet-500/20 border-t-violet-500 rounded-full animate-spin" />
          <p className="text-sm text-slate-400 mt-4">Загрузка...</p>
        </div>
      ) : !notifications || notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4">
          <Bell size={48} className="text-slate-700 mb-4" />
          <p className="text-sm text-slate-400">Нет уведомлений</p>
          <p className="text-xs text-slate-600 mt-1">Здесь появятся важные события</p>
        </div>
      ) : (
        <div className="px-4 pb-6 space-y-2">
          {notifications.map((n: any) => (
            <button
              key={n.id}
              onClick={() => !n.read && handleMarkRead(n.id)}
              className={`w-full text-left glass rounded-xl p-4 flex items-start gap-3 transition-all ${!n.read ? 'border border-violet-500/20 bg-violet-500/5' : 'border border-white/5 opacity-70'}`}
            >
              <div className="w-10 h-10 rounded-xl bg-slate-800/60 flex items-center justify-center flex-shrink-0">
                {getIcon(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-slate-200">{n.title}</h3>
                  {!n.read && <div className="w-2 h-2 rounded-full bg-violet-400 flex-shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{n.message}</p>
                <span className="text-[10px] text-slate-600 mt-1 block">{new Date(n.createdAt).toLocaleString('ru-RU')}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
