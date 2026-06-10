import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Shield, Users, Gamepad2, BarChart3, Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface Props {
  onBack: () => void;
}

interface PromoCode {
  id: string;
  code: string;
  bonusPercent: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
}

interface CasinoSetting {
  id: string;
  name: string;
  enabled: boolean;
  minBet: number;
  maxBet: number;
  houseEdge: number;
}

export function AdminPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [activeSection, setActiveSection] = useState<'overview' | 'promocodes' | 'casino' | 'users'>('overview');

  // Promo codes state
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([
    { id: '1', code: 'WELCOME', bonusPercent: 20, maxUses: 100, usedCount: 45, active: true, expiresAt: '2026-12-31' },
    { id: '2', code: 'BONUS50', bonusPercent: 50, maxUses: 50, usedCount: 12, active: true, expiresAt: '2026-06-30' },
    { id: '3', code: 'START', bonusPercent: 15, maxUses: 200, usedCount: 89, active: false, expiresAt: '2026-05-31' },
  ]);
  const [newCode, setNewCode] = useState('');
  const [newBonus, setNewBonus] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('');

  // Casino settings
  const [casinoSettings, setCasinoSettings] = useState<CasinoSetting[]>([
    { id: 'slots', name: 'Слоты', enabled: true, minBet: 1, maxBet: 1000, houseEdge: 5 },
    { id: 'roulette', name: 'Рулетка', enabled: true, minBet: 1, maxBet: 5000, houseEdge: 2.7 },
    { id: 'crash', name: 'Крэш', enabled: true, minBet: 1, maxBet: 10000, houseEdge: 1 },
    { id: 'dice', name: 'Дайс', enabled: true, minBet: 1, maxBet: 5000, houseEdge: 1 },
    { id: 'poker', name: 'Покер', enabled: true, minBet: 10, maxBet: 10000, houseEdge: 0 },
    { id: 'blackjack', name: 'Блэкджек', enabled: true, minBet: 5, maxBet: 5000, houseEdge: 0.5 },
    { id: 'durak', name: 'Дурак', enabled: true, minBet: 5, maxBet: 5000, houseEdge: 0 },
  ]);

  const toggleCasinoGame = (id: string) => {
    setCasinoSettings(prev => prev.map(s => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  const updateCasinoSetting = (id: string, field: keyof CasinoSetting, value: number) => {
    setCasinoSettings(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const togglePromoCode = (id: string) => {
    setPromoCodes(prev => prev.map(p => p.id === id ? { ...p, active: !p.active } : p));
  };

  const deletePromoCode = (id: string) => {
    setPromoCodes(prev => prev.filter(p => p.id !== id));
  };

  const addPromoCode = () => {
    if (!newCode.trim() || !newBonus || !newMaxUses) return;
    setPromoCodes(prev => [...prev, {
      id: Date.now().toString(),
      code: newCode.toUpperCase(),
      bonusPercent: parseInt(newBonus),
      maxUses: parseInt(newMaxUses),
      usedCount: 0,
      active: true,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    }]);
    setNewCode('');
    setNewBonus('');
    setNewMaxUses('');
    dispatch({ type: 'SET_TOAST', payload: { message: 'Промокод создан!', type: 'success' } });
  };

  // Stats
  const totalBets = state.casinoHistory.reduce((sum, h) => sum + h.bet, 0);
  const totalWins = state.casinoHistory.reduce((sum, h) => sum + h.win, 0);
  const totalGames = state.casinoHistory.length;

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-danger flex items-center gap-2">
            <Shield size={20} /> Админка
          </h1>
          <p className="text-[10px] text-slate-500">Управление казино и системой</p>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="px-4 pb-3">
        <div className="flex gap-1 glass rounded-xl p-1">
          {[
            { id: 'overview' as const, icon: BarChart3, label: 'Обзор' },
            { id: 'promocodes' as const, icon: Plus, label: 'Промокоды' },
            { id: 'casino' as const, icon: Gamepad2, label: 'Казино' },
            { id: 'users' as const, icon: Users, label: 'Игроки' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold btn-press flex items-center justify-center gap-1 transition-all ${
                activeSection === tab.id ? 'gradient-danger text-white' : 'text-slate-400'
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview */}
      {activeSection === 'overview' && (
        <div className="px-4 pb-6 space-y-3">
          {/* Stats cards */}
          <div className="grid grid-cols-2 gap-2">
            <div className="glass rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-500">Всего ставок</p>
              <p className="text-xl font-bold text-amber-400 font-mono">{totalBets.toLocaleString()}</p>
            </div>
            <div className="glass rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-500">Всего выигрышей</p>
              <p className="text-xl font-bold text-emerald-400 font-mono">{totalWins.toLocaleString()}</p>
            </div>
            <div className="glass rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-500">Игр сыграно</p>
              <p className="text-xl font-bold text-violet-300 font-mono">{totalGames}</p>
            </div>
            <div className="glass rounded-xl p-3 text-center">
              <p className="text-[10px] text-slate-500">Рефералов</p>
              <p className="text-xl font-bold text-blue-400 font-mono">{state.referralCount}</p>
            </div>
          </div>

          {/* Recent casino history */}
          <div className="glass rounded-xl p-3">
            <h3 className="text-sm font-bold text-slate-300 mb-2">История игр</h3>
            {state.casinoHistory.slice(0, 10).map(h => (
              <div key={h.id} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
                <span className="text-xs text-slate-400 capitalize">{h.game}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">-{h.bet}</span>
                  <span className={`text-xs font-bold font-mono ${h.win > 0 ? 'text-emerald-400' : 'text-slate-600'}`}>
                    {h.win > 0 ? `+${h.win}` : '0'}
                  </span>
                </div>
              </div>
            ))}
            {state.casinoHistory.length === 0 && <p className="text-xs text-slate-600 text-center">Нет данных</p>}
          </div>
        </div>
      )}

      {/* Promo codes */}
      {activeSection === 'promocodes' && (
        <div className="px-4 pb-6 space-y-3">
          {/* Create promo */}
          <div className="glass rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">Создать промокод</h3>
            <div className="space-y-2">
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Код (например: BONUS20)"
                className="w-full bg-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={newBonus}
                  onChange={(e) => setNewBonus(e.target.value)}
                  placeholder="% бонуса"
                  className="flex-1 bg-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50"
                />
                <input
                  type="number"
                  value={newMaxUses}
                  onChange={(e) => setNewMaxUses(e.target.value)}
                  placeholder="Макс. использований"
                  className="flex-1 bg-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50"
                />
              </div>
              <button onClick={addPromoCode}
                className="w-full py-2.5 rounded-xl gradient-danger text-white text-sm font-bold btn-press flex items-center justify-center gap-2">
                <Plus size={16} /> Создать
              </button>
            </div>
          </div>

          {/* List promo codes */}
          <div className="space-y-2">
            {promoCodes.map(pc => (
              <div key={pc.id} className={`glass rounded-xl p-3 ${pc.active ? 'border border-emerald-500/20' : 'border border-white/5 opacity-60'}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-200 font-mono">{pc.code}</span>
                    <span className="text-[10px] bg-violet-500/20 text-violet-300 px-1.5 py-0.5 rounded-full">{pc.bonusPercent}%</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => togglePromoCode(pc.id)} className="btn-press">
                      {pc.active ? <ToggleRight size={20} className="text-emerald-400" /> : <ToggleLeft size={20} className="text-slate-600" />}
                    </button>
                    <button onClick={() => deletePromoCode(pc.id)} className="btn-press ml-1">
                      <Trash2 size={16} className="text-red-400" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Использовано: {pc.usedCount}/{pc.maxUses}</span>
                  <span>До: {pc.expiresAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Casino settings */}
      {activeSection === 'casino' && (
        <div className="px-4 pb-6 space-y-3">
          {casinoSettings.map(cs => (
            <div key={cs.id} className="glass rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleCasinoGame(cs.id)} className="btn-press">
                    {cs.enabled ? <ToggleRight size={22} className="text-emerald-400" /> : <ToggleLeft size={22} className="text-slate-600" />}
                  </button>
                  <span className={`text-sm font-bold ${cs.enabled ? 'text-slate-200' : 'text-slate-600'}`}>{cs.name}</span>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${cs.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-600'}`}>
                  {cs.enabled ? 'ON' : 'OFF'}
                </span>
              </div>

              {cs.enabled && (
                <div className="grid grid-cols-3 gap-2 mt-2 animate-slide-down">
                  <div>
                    <label className="text-[10px] text-slate-500 block">Min ставка</label>
                    <input
                      type="number"
                      value={cs.minBet}
                      onChange={(e) => updateCasinoSetting(cs.id, 'minBet', parseInt(e.target.value) || 1)}
                      className="w-full bg-slate-800 rounded px-2 py-1 text-xs text-slate-200 outline-none border border-white/5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">Max ставка</label>
                    <input
                      type="number"
                      value={cs.maxBet}
                      onChange={(e) => updateCasinoSetting(cs.id, 'maxBet', parseInt(e.target.value) || 100)}
                      className="w-full bg-slate-800 rounded px-2 py-1 text-xs text-slate-200 outline-none border border-white/5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 block">House Edge %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cs.houseEdge}
                      onChange={(e) => updateCasinoSetting(cs.id, 'houseEdge', parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-800 rounded px-2 py-1 text-xs text-slate-200 outline-none border border-white/5"
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Users */}
      {activeSection === 'users' && (
        <div className="px-4 pb-6">
          <div className="glass rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">Информация об игроке</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Кликов</span>
                <span className="text-slate-300 font-mono">{state.clickCount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">IZ</span>
                <span className="text-amber-400 font-mono">{state.currency.iz.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Stars</span>
                <span className="text-blue-400 font-mono">{state.currency.stars.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">IZP</span>
                <span className="text-violet-300 font-mono">{state.currency.izp.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Рефералов</span>
                <span className="text-emerald-400 font-mono">{state.referralCount}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Режим</span>
                <span className="text-slate-300 capitalize">{state.gameMode}</span>
              </div>
            </div>

            <h4 className="text-xs font-bold text-slate-400 mt-4 mb-2">Скины</h4>
            <div className="space-y-1">
              {state.skins.map(s => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />
                    <span className={s.active ? 'text-violet-300' : 'text-slate-500'}>{s.name}</span>
                  </div>
                  <span className={s.owned ? 'text-emerald-400' : 'text-slate-600'}>
                    {s.owned ? (s.active ? 'Активен' : 'Куплен') : `${s.price.toLocaleString()} IZ`}
                  </span>
                </div>
              ))}
            </div>

            {/* Test controls */}
            <h4 className="text-xs font-bold text-slate-400 mt-4 mb-2">Тестовые функции</h4>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'iz', amount: 10000 } })}
                className="py-2 rounded-lg bg-amber-500/20 text-amber-400 text-xs font-bold btn-press">+10K IZ</button>
              <button onClick={() => dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: 100 } })}
                className="py-2 rounded-lg bg-violet-500/20 text-violet-300 text-xs font-bold btn-press">+100 IZP</button>
              <button onClick={() => dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'stars', amount: 10 } })}
                className="py-2 rounded-lg bg-blue-500/20 text-blue-400 text-xs font-bold btn-press">+10 Stars</button>
              <button onClick={() => dispatch({ type: 'INCREMENT_REFERRAL' })}
                className="py-2 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold btn-press">+1 реферал</button>
            </div>
          </div>
        </div>
      )}

      <div className="pb-20" />
    </div>
  );
}
