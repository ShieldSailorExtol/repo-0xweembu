import { useGame, getLevelExp } from '@/context/GameContext';
import { trpc } from '@/providers/trpc';
import { Star, Zap, Trophy, ChevronRight, Crown, Settings, Users, Copy, Check } from 'lucide-react';
import { useState } from 'react';

export function ProfilePage() {
  const { state } = useGame();
  const [showMissions, setShowMissions] = useState(false);
  const { data: me } = trpc.telegram.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });

  const { data: tasks } = trpc.task.myTasks.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const completeTask = trpc.task.complete.useMutation();
  const claimReward = trpc.task.claimReward.useMutation();
  const utils = trpc.useUtils();

  const expNeeded = getLevelExp(state.stats.level);
  const expPercent = (state.stats.experience / expNeeded) * 100;

  const handleCompleteTask = async (taskId: number) => {
    await completeTask.mutateAsync({ taskId });
    utils.task.myTasks.invalidate();
  };

  const handleClaimReward = async (taskId: number) => {
    await claimReward.mutateAsync({ taskId });
    utils.task.myTasks.invalidate();
    utils.game.getState.invalidate();
  };

  const { data: refData } = trpc.referral.myReferrals.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const [copied, setCopied] = useState(false);

  const handleCopyRef = () => {
    if (refData?.link) {
      navigator.clipboard.writeText(refData.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-violet-900/20 to-transparent" />
        <div className="relative px-4 pt-4 pb-4">
          <h1 className="text-2xl font-bold text-gradient-primary flex items-center gap-2">
            <Crown size={24} /> Профиль
          </h1>
        </div>
      </div>

      {/* Avatar & Info */}
      <div className="px-4 pb-4">
        <div className="glass rounded-2xl p-4 flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0">
            {me?.name?.charAt(0) || me?.username?.charAt(0) || '?'}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-slate-100 truncate">{me?.name || me?.username || 'Игрок'}</h2>
            <p className="text-xs text-slate-400">@{me?.username || 'unknown'}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs bg-violet-500/20 text-violet-300 px-2 py-0.5 rounded-full font-medium">Ур. {state.stats.level}</span>
              {state.isAdmin && <span className="text-xs bg-red-500/20 text-red-300 px-2 py-0.5 rounded-full font-medium">Админ</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Level Progress */}
      <div className="px-4 pb-4">
        <div className="glass rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-300">Опыт</span>
            <span className="text-xs text-slate-500 font-mono">{state.stats.experience}/{expNeeded}</span>
          </div>
          <div className="h-2.5 bg-slate-800/80 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-600 to-violet-300 rounded-full transition-all duration-500" style={{ width: `${expPercent}%` }} />
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="px-4 pb-4">
        <h3 className="text-sm font-semibold text-slate-300 mb-3">Статистика</h3>
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'Всего кликов', value: state.stats.totalClicks.toLocaleString('ru-RU'), icon: <Star size={14} className="text-amber-400" /> },
            { label: 'Заработано Stars', value: state.stats.totalStarsEarned.toFixed(2), icon: <img src="/images/icon_stars.png" className="w-4 h-4 object-contain" alt="" /> },
            { label: 'Крит. ударов', value: state.stats.critHits.toString(), icon: <Zap size={14} className="text-red-400" /> },
            { label: 'Игр в казино', value: state.stats.casinoGamesPlayed.toString(), icon: <img src="/images/icon_slots.png" className="w-4 h-4 object-contain" alt="" /> },
            { label: 'Побед в казино', value: state.stats.casinoWins.toString(), icon: <Trophy size={14} className="text-amber-400" /> },
            { label: 'Ставок', value: state.stats.totalWagered.toFixed(0), icon: <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" /> },
          ].map((s, i) => (
            <div key={i} className="glass rounded-xl p-3">
              <div className="flex items-center gap-2 mb-1">{s.icon}<span className="text-xs text-slate-500">{s.label}</span></div>
              <div className="font-mono text-sm text-slate-200 font-semibold">{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Referrals */}
      <div className="px-4 pb-4">
        <div className="glass rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Users size={16} className="text-violet-400" />
              <span className="text-sm font-medium text-slate-200">Рефералы</span>
            </div>
            <span className="text-xs text-slate-500">{refData?.count ?? 0} / 5</span>
          </div>
          <p className="text-xs text-slate-400 mb-3">
            Пригласите 5 друзей, чтобы разблокировать вывод средств.
          </p>
          {refData?.link && (
            <button
              onClick={handleCopyRef}
              className="w-full py-2 rounded-lg bg-slate-800 text-xs text-slate-300 flex items-center justify-center gap-2 btn-press"
            >
              {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
              {copied ? 'Скопировано!' : 'Копировать реферальную ссылку'}
            </button>
          )}
        </div>
      </div>

      {/* Missions */}
      <div className="px-4 pb-4">
        <button onClick={() => setShowMissions(!showMissions)} className="w-full glass rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <Trophy size={18} className="text-violet-400" />
            </div>
            <div className="text-left">
              <div className="text-sm font-medium text-slate-200">Миссии</div>
              <div className="text-xs text-slate-500">{state.missions.filter((m: typeof state.missions[number]) => m.completed).length}/{state.missions.length} выполнено</div>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-500" />
        </button>
        {showMissions && (
          <div className="mt-3 space-y-2">
            {state.missions.map((m: typeof state.missions[number]) => (
              <div key={m.id} className={`glass rounded-xl p-3 ${m.completed ? 'border border-green-500/20' : ''}`}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm text-slate-200">{m.description}</span>
                  {m.completed && <span className="text-xs bg-green-500/20 text-green-300 px-2 py-0.5 rounded-full">Выполнено</span>}
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 rounded-full transition-all" style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }} />
                </div>
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-slate-500">{m.progress}/{m.target}</span>
                  <span className="text-[10px] text-amber-400">+{m.rewardAmount} {m.rewardCurrency}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tasks from server */}
      {tasks && tasks.length > 0 && (
        <div className="px-4 pb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">Задания</h3>
          <div className="space-y-2">
            {tasks.map((t: any) => (
              <div key={t.id} className={`glass rounded-xl p-3 ${t.completed ? 'border border-green-500/20' : ''}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {t.type === 'youtube' && <img src="/images/icon_youtube.png" className="w-5 h-5 object-contain" alt="" />}
                    {t.type === 'telegram' && <img src="/images/icon_telegram.png" className="w-5 h-5 object-contain" alt="" />}
                    {t.type === 'visit' && <Star size={16} className="text-cyan-400" />}
                    {t.type === 'custom' && <Settings size={16} className="text-slate-400" />}
                    <span className="text-sm text-slate-200">{t.title}</span>
                  </div>
                  <span className="text-[10px] bg-amber-500/10 text-amber-300 px-2 py-0.5 rounded-full">+{Number(t.rewardStars)}⭐</span>
                </div>
                <p className="text-xs text-slate-500 mb-2">{t.description}</p>
                {t.targetUrl && <a href={t.targetUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-cyan-400 underline">Перейти</a>}
                <div className="flex gap-2 mt-2">
                  {!t.completed && (
                    <button onClick={() => handleCompleteTask(t.id)} className="flex-1 py-1.5 rounded-lg gradient-primary text-white text-xs font-medium btn-press">
                      Выполнить
                    </button>
                  )}
                  {t.completed && !t.rewarded && (
                    <button onClick={() => handleClaimReward(t.id)} className="flex-1 py-1.5 rounded-lg gradient-gold text-slate-900 text-xs font-bold btn-press">
                      Забрать награду
                    </button>
                  )}
                  {t.rewarded && (
                    <span className="flex-1 py-1.5 rounded-lg bg-green-500/10 text-green-300 text-xs text-center">Получено</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
