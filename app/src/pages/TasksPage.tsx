import { useMemo, useState } from 'react';
import { trpc } from '@/providers/trpc';
import { useGame } from '@/context/GameContext';
import { notifyBot } from '@/lib/botBridge';
import { Globe, ExternalLink, Check, Gift, Star, Youtube, Send, Users, ArrowLeft } from 'lucide-react';

type TaskType = 'youtube' | 'telegram' | 'visit' | 'custom';
type LocalState = 'idle' | 'done' | 'claimed';

interface LocalTask {
  id: string;
  type: TaskType;
  title: string;
  description: string;
  targetUrl?: string;
  rewardStars?: number;
  rewardIz?: number;
  rewardIzp?: number;
}

const DEFAULT_TASKS: LocalTask[] = [
  { id: 'tg_channel', type: 'telegram', title: 'Подпишись на канал IZLOM', description: 'Подпишись на наш Telegram-канал и будь в курсе новостей', targetUrl: 'https://t.me/id_l_ru', rewardIz: 50 },
  { id: 'tg_chat', type: 'telegram', title: 'Вступи в чат сообщества', description: 'Заходи в общий чат — общайся и получай бонусы', targetUrl: 'https://t.me/id_l_ru', rewardIz: 30 },
  { id: 'visit_site', type: 'visit', title: 'Открой сайт id-l.ru', description: 'Перейди на наш сайт и осмотрись', targetUrl: 'https://id-l.ru', rewardIz: 20 },
  { id: 'youtube', type: 'youtube', title: 'Смотри наш YouTube', description: 'Загляни на YouTube-канал и поставь лайк', targetUrl: 'https://youtube.com', rewardIz: 25 },
  { id: 'first_spin', type: 'custom', title: 'Сделай спин в слотах', description: 'Крутани барабаны в разделе «Слоты» хотя бы раз', rewardIzp: 10 },
  { id: 'open_case', type: 'custom', title: 'Открой бесплатный кейс', description: 'Забери бесплатный кейс в разделе «Кейсы»', rewardIzp: 15 },
  { id: 'invite_friend', type: 'custom', title: 'Пригласи друга', description: 'Позови друга в IZLOM по своей реф-ссылке', rewardIz: 100 },
  { id: 'daily_login', type: 'custom', title: 'Ежедневный вход', description: 'Заходи каждый день и получай награду', rewardIzp: 5 },
];

const LS_KEY = 'izlom_tasks_state';

function loadState(): Record<string, LocalState> {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); } catch { return {}; }
}

const TypeIcon = ({ type }: { type: TaskType }) => {
  if (type === 'youtube') return <Youtube size={24} className="text-red-400" />;
  if (type === 'telegram') return <Send size={24} className="text-sky-400" />;
  if (type === 'visit') return <Globe size={24} className="text-cyan-400" />;
  return <Star size={24} className="text-violet-400" />;
};

export function TasksPage({ onBack }: { onBack?: () => void }) {
  const { dispatch } = useGame();
  const { data: serverTasks } = trpc.task.myTasks.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });

  const [local, setLocal] = useState<Record<string, LocalState>>(loadState);
  const persist = (next: Record<string, LocalState>) => {
    setLocal(next);
    try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const tasks = useMemo<LocalTask[]>(() => {
    if (serverTasks && serverTasks.length > 0) {
      return serverTasks.map((t: any) => ({
        id: String(t.id), type: (t.type as TaskType) || 'custom', title: t.title,
        description: t.description, targetUrl: t.targetUrl,
        rewardStars: Number(t.rewardStars) || 0, rewardIz: Number(t.rewardIz) || 0, rewardIzp: Number(t.rewardIzp) || 0,
      }));
    }
    return DEFAULT_TASKS;
  }, [serverTasks]);

  const markDone = (id: string) => {
    if (local[id] === 'claimed') return;
    persist({ ...local, [id]: 'done' });
  };

  const claim = (t: LocalTask) => {
    if (local[t.id] === 'claimed') return;
    if (t.rewardStars) dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'stars', amount: t.rewardStars } });
    if (t.rewardIz) dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'iz', amount: t.rewardIz } });
    if (t.rewardIzp) dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: t.rewardIzp } });
    const reward = [t.rewardStars && `+${t.rewardStars}⭐`, t.rewardIz && `+${t.rewardIz} IZ`, t.rewardIzp && `+${t.rewardIzp} IZP`].filter(Boolean).join(' ');
    dispatch({ type: 'SET_TOAST', payload: { message: `Награда получена: ${reward}`, type: 'success' } });
    notifyBot('task_reward', { title: t.title, reward });
    persist({ ...local, [t.id]: 'claimed' });
  };

  return (
    <div className="flex flex-col min-h-full">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-cyan-900/20 to-transparent" />
        <div className="relative px-4 pt-4 pb-4">
          <div className="flex items-center gap-3">
            {onBack && (
              <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press shrink-0">
                <ArrowLeft size={20} className="text-slate-300" />
              </button>
            )}
            <div>
              <h1 className="text-2xl font-bold text-gradient-cyan flex items-center gap-2">
                <img src="/images/icon_tasks.png" className="w-7 h-7 object-contain" alt="" /> Задания
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">Выполняй задания и получай награды</p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pb-6 space-y-3">
        {tasks.map((t) => {
          const st: LocalState = local[t.id] || 'idle';
          return (
            <div key={t.id} className={`glass rounded-2xl p-4 transition-all ${st === 'claimed' ? 'border border-green-500/20' : 'border border-white/5'}`}>
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-800/60 flex items-center justify-center flex-shrink-0">
                  <TypeIcon type={t.type} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-100">{t.title}</h3>
                    {st === 'claimed' && <span className="text-[10px] bg-green-500/20 text-green-300 px-2 py-0.5 rounded-full">Получено</span>}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{t.description}</p>
                  <div className="flex items-center gap-3 mt-2">
                    {!!t.rewardStars && (
                      <span className="flex items-center gap-1 text-xs text-amber-400">
                        <img src="/images/icon_stars.png" className="w-3 h-3 object-contain" alt="" /> +{t.rewardStars}
                      </span>
                    )}
                    {!!t.rewardIz && (
                      <span className="flex items-center gap-1 text-xs text-cyan-400">
                        <img src="/images/icon_iz.png" className="w-3 h-3 object-contain" alt="" /> +{t.rewardIz}
                      </span>
                    )}
                    {!!t.rewardIzp && (
                      <span className="flex items-center gap-1 text-xs text-violet-400">
                        <img src="/images/icon_izp.png" className="w-3 h-3 object-contain" alt="" /> +{t.rewardIzp}
                      </span>
                    )}
                  </div>
                  {t.targetUrl && (
                    <a href={t.targetUrl} target="_blank" rel="noopener noreferrer" onClick={() => markDone(t.id)} className="inline-flex items-center gap-1 mt-2 text-xs text-cyan-400 hover:text-cyan-300">
                      <ExternalLink size={12} /> Перейти
                    </a>
                  )}
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                {st === 'idle' && (
                  <button onClick={() => markDone(t.id)} className="flex-1 py-2.5 rounded-xl gradient-primary text-white text-sm font-semibold btn-press flex items-center justify-center gap-2">
                    <Check size={16} /> Выполнить
                  </button>
                )}
                {st === 'done' && (
                  <button onClick={() => claim(t)} className="flex-1 py-2.5 rounded-xl gradient-gold text-slate-900 text-sm font-bold btn-press flex items-center justify-center gap-2">
                    <Gift size={16} /> Забрать награду
                  </button>
                )}
                {st === 'claimed' && (
                  <div className="flex-1 py-2.5 rounded-xl bg-green-500/10 text-green-300 text-sm text-center flex items-center justify-center gap-2">
                    <Check size={16} /> Выполнено
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-4 pb-6">
        <div className="glass rounded-xl p-3 flex items-center gap-2 text-xs text-slate-400">
          <Users size={16} className="text-violet-400" />
          Новые задания появляются регулярно — заглядывай чаще!
        </div>
      </div>
    </div>
  );
}
