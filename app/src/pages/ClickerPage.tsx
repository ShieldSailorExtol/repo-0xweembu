import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame, SKIN_IMAGES } from '@/context/GameContext';
import { Zap, TrendingUp, Star, Diamond, ShoppingBag, Swords, Info, ChevronRight, MousePointer, Package, ListChecks, MousePointerClick, BatteryCharging, Battery, Bot as BotIcon } from 'lucide-react';
import type { GameTab } from '@/types';
import { AdBanner } from '@/components/AdBanner';

interface Props {
  onNavigate: (tab: GameTab) => void;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  timestamp: number;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
  timestamp: number;
}

interface Upgrades { multitap: number; energyLimit: number; recharge: number; autoclick: number; }

const UPG_KEY = 'izlom_clicker_upgrades';
const DEFAULT_UPGRADES: Upgrades = { multitap: 0, energyLimit: 0, recharge: 0, autoclick: 0 };

function loadUpgrades(): Upgrades {
  try { return { ...DEFAULT_UPGRADES, ...JSON.parse(localStorage.getItem(UPG_KEY) || '{}') }; } catch { return { ...DEFAULT_UPGRADES }; }
}

const upgradeCost = (base: number, level: number) => Math.floor(base * Math.pow(2.2, level));

const UPGRADE_DEFS = [
  { key: 'multitap' as const, name: 'Мультитап', desc: '+1 IZ за клик', base: 500, max: 20, icon: MousePointerClick, color: 'text-amber-400' },
  { key: 'energyLimit' as const, name: 'Запас энергии', desc: '+500 к лимиту', base: 800, max: 10, icon: Battery, color: 'text-emerald-400' },
  { key: 'recharge' as const, name: 'Скорость зарядки', desc: '+1 энергии/сек', base: 1000, max: 10, icon: BatteryCharging, color: 'text-cyan-400' },
  { key: 'autoclick' as const, name: 'Автокликер', desc: '+1 IZ/сек автоматом', base: 2500, max: 15, icon: BotIcon, color: 'text-violet-400' },
];

export function ClickerPage({ onNavigate }: Props) {
  const { state, dispatch } = useGame();
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [clickScale, setClickScale] = useState(false);
  const [showUpgradeHint, setShowUpgradeHint] = useState(false);
  const [upgrades, setUpgrades] = useState<Upgrades>(loadUpgrades);
  const maxEnergy = 1000 + upgrades.energyLimit * 500;
  const [energy, setEnergy] = useState(maxEnergy);
  const [skinColor, setSkinColor] = useState('#6366f1');
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const floatId = useRef(0);
  const rippleId = useRef(0);

  // Auto-regenerate energy
  useEffect(() => {
    const interval = setInterval(() => {
      setEnergy(prev => Math.min(maxEnergy, prev + 1 + upgrades.recharge));
    }, 1000);
    return () => clearInterval(interval);
  }, [maxEnergy, upgrades.recharge]);

  // Autoclicker passive income
  useEffect(() => {
    if (upgrades.autoclick <= 0) return;
    const interval = setInterval(() => {
      dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'iz', amount: upgrades.autoclick } });
    }, 1000);
    return () => clearInterval(interval);
  }, [upgrades.autoclick, dispatch]);

  const buyUpgrade = (key: keyof Upgrades, base: number, max: number) => {
    const level = upgrades[key];
    if (level >= max) return;
    const cost = upgradeCost(base, level);
    if (state.currency.iz < cost) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZ!', type: 'error' } });
      return;
    }
    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'iz', amount: cost } });
    setUpgrades(prev => {
      const next = { ...prev, [key]: prev[key] + 1 };
      try { localStorage.setItem(UPG_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    dispatch({ type: 'SET_TOAST', payload: { message: 'Улучшение куплено!', type: 'success' } });
  };

  // Show tutorial on first visit
  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem('izlom_tutorial_seen');
    if (!hasSeenTutorial) {
      setShowTutorial(true);
    }
  }, []);

  const tutorialSteps = [
    { title: 'Добро пожаловать!', desc: 'Это IZLOM - кликер с казино. Кликай на кнопку, зарабатывай коины и звезды!' },
    { title: 'Кликер', desc: 'Каждый клик дает 1 IZ и 0.01 Telegram Stars. Чем больше кликаешь, тем больше зарабатываешь!' },
    { title: 'Казино', desc: 'В казино есть слоты, рулетка, покер, блэкджек и дурак. Используй IZP для ставок!' },
    { title: 'Обменник', desc: 'Обменивай звезды на IZP и наоборот. IZP - это премиум валюта для казино!' },
    { title: 'Магазин', desc: 'Покупай скины для кнопки кликера. Каждый скин дает уникальные бонусы!' },
  ];

  const handleTutorialNext = () => {
    if (tutorialStep < tutorialSteps.length - 1) {
      setTutorialStep(prev => prev + 1);
    } else {
      setShowTutorial(false);
      localStorage.setItem('izlom_tutorial_seen', 'true');
    }
  };

  const handleTap = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (energy < 1) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Нет энергии! Жди восстановления...', type: 'error' } });
      return;
    }

    // Get click position
    let clientX: number, clientY: number;
    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      clientX = touch.clientX;
      clientY = touch.clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    // Update state
    dispatch({ type: 'CLICK' });
    if (upgrades.multitap > 0) {
      dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'iz', amount: upgrades.multitap } });
    }
    setEnergy(prev => Math.max(0, prev - 1));
    setClickScale(true);
    setTimeout(() => setClickScale(false), 100);

    // Floating text
    const id = ++floatId.current;
    const offsetX = (Math.random() - 0.5) * 60;
    setFloatingTexts(prev => [...prev.slice(-15), { id, x: clientX + offsetX, y: clientY - 20, text: `+${1 + upgrades.multitap} IZ`, timestamp: Date.now() }]);
    setTimeout(() => setFloatingTexts(prev => prev.filter(f => f.id !== id)), 1200);

    // Stars floating text (with 10% chance)
    if (Math.random() < 0.1) {
      const starId = ++floatId.current;
      setTimeout(() => {
        setFloatingTexts(prev => [...prev.slice(-15), { id: starId, x: clientX + offsetX + 20, y: clientY - 50, text: '+0.01', timestamp: Date.now() }]);
        setTimeout(() => setFloatingTexts(prev => prev.filter(f => f.id !== starId)), 1200);
      }, 100);
    }

    // Ripple
    const rid = ++rippleId.current;
    setRipples(prev => [...prev.slice(-5), { id: rid, x: clientX, y: clientY, timestamp: Date.now() }]);
    setTimeout(() => setRipples(prev => prev.filter(r => r.id !== rid)), 600);

    // Haptic
    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }
  }, [dispatch, energy, upgrades.multitap]);

  const multiplier = Math.floor(state.clickCount / 1000);
  const currentSkin = state.skins.find(s => s.active);

  // Computed skin color
  useEffect(() => {
    if (currentSkin) {
      const colors: Record<string, string> = {
        gold: '#fbbf24', emerald: '#10b981', ruby: '#ef4444', diamond: '#06b6d4',
        cosmic: '#8b5cf6', inferno: '#f97316', frost: '#3b82f6', neon: '#22c55e',
        shadow: '#6366f1', royal: '#a855f7',
      };
      setSkinColor(colors[currentSkin.id] || '#6366f1');
    }
  }, [currentSkin]);

  return (
    <div className="flex flex-col min-h-full relative" ref={containerRef}>
      {/* Tutorial Overlay */}
      {showTutorial && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 max-w-xs w-full text-center border border-violet-500/30 animate-slide-down">
            <div className="w-16 h-16 rounded-full gradient-primary flex items-center justify-center mx-auto mb-4">
              <MousePointer size={28} className="text-white" />
            </div>
            <h3 className="text-lg font-bold text-slate-100 mb-2">{tutorialSteps[tutorialStep].title}</h3>
            <p className="text-sm text-slate-400 mb-6">{tutorialSteps[tutorialStep].desc}</p>
            <div className="flex items-center justify-center gap-1 mb-4">
              {tutorialSteps.map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full ${i === tutorialStep ? 'bg-violet-400' : 'bg-slate-600'}`} />
              ))}
            </div>
            <button onClick={handleTutorialNext} className="w-full py-3 rounded-xl gradient-primary text-white font-bold flex items-center justify-center gap-2 btn-press">
              {tutorialStep < tutorialSteps.length - 1 ? 'Далее' : 'Начать!'}
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Floating texts */}
      <div className="fixed inset-0 pointer-events-none z-50">
        {floatingTexts.map(ft => {
          const age = Date.now() - ft.timestamp;
          const progress = Math.min(age / 1200, 1);
          return (
            <div
              key={ft.id}
              className="absolute text-lg font-bold font-mono animate-float-up pointer-events-none select-none"
              style={{
                left: ft.x,
                top: ft.y,
                opacity: 1 - progress,
                transform: `translateY(-${progress * 80}px) scale(${1 - progress * 0.3})`,
                color: ft.text.includes('IZ') ? '#fbbf24' : '#818cf8',
                textShadow: '0 2px 4px rgba(0,0,0,0.5)',
              }}
            >
              {ft.text} {ft.text.includes('IZ') ? (
                <img src="/images/icon_iz.png" className="w-4 h-4 inline object-contain" alt="" />
              ) : (
                <img src="/images/icon_stars.png" className="w-4 h-4 inline object-contain" alt="" />
              )}
            </div>
          );
        })}
      </div>

      {/* Ripples */}
      <div className="fixed inset-0 pointer-events-none z-40">
        {ripples.map(r => (
          <div
            key={r.id}
            className="absolute rounded-full border-2 pointer-events-none"
            style={{
              left: r.x - 20,
              top: r.y - 20,
              width: 40,
              height: 40,
              borderColor: skinColor,
              animation: 'ripple-expand 0.6s ease-out forwards',
            }}
          />
        ))}
      </div>

      {/* Top info bar */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <div>
            <span className="text-[10px] text-slate-500">Кликов</span>
            <p className="font-mono text-sm text-slate-100 font-bold">{state.clickCount.toLocaleString()}</p>
          </div>
        </div>
        <div className="text-center">
          <span className="text-[10px] text-slate-500">Множитель</span>
          <p className="font-mono text-sm text-amber-400 font-bold">x{multiplier}</p>
        </div>
        <button
          onClick={() => setShowUpgradeHint(!showUpgradeHint)}
          className="w-8 h-8 rounded-full glass flex items-center justify-center btn-press"
        >
          <Info size={14} className="text-slate-400" />
        </button>
      </div>

      {/* Currency bar */}
      <div className="px-4 pb-2">
        <div className="glass rounded-xl p-3 grid grid-cols-3 gap-2">
          <div className="text-center border-r border-white/5">
            <div className="flex items-center justify-center gap-1 mb-0.5">
              <img src="/images/icon_iz.png" className="w-4 h-4 object-contain" alt="" />
              <span className="text-[10px] text-slate-500">IZ</span>
            </div>
            <span className="font-mono text-sm text-slate-100 font-bold">{state.currency.iz.toLocaleString()}</span>
          </div>
          <div className="text-center border-r border-white/5">
            <div className="flex items-center justify-center gap-1 mb-0.5">
              <img src="/images/icon_stars.png" className="w-4 h-4 object-contain" alt="" />
              <span className="text-[10px] text-slate-500">Stars</span>
            </div>
            <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.stars.toFixed(2)}</span>
          </div>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1 mb-0.5">
              <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
              <span className="text-[10px] text-slate-500">IZP</span>
            </div>
            <span className="font-mono text-sm text-violet-300 font-bold">{state.currency.izp.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Ad banner */}
      <div className="px-4 pb-2">
        <AdBanner />
      </div>

      {/* Energy bar */}
      <div className="px-4 pb-2">
        <div className="glass rounded-lg p-2 flex items-center gap-2">
          <Zap size={14} className="text-amber-400" />
          <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${(energy / maxEnergy) * 100}%`,
                background: energy > 300 ? 'linear-gradient(90deg, #f59e0b, #fbbf24)' : energy > 100 ? 'linear-gradient(90deg, #ef4444, #f59e0b)' : 'linear-gradient(90deg, #dc2626, #ef4444)',
              }}
            />
          </div>
          <span className="text-[10px] text-slate-400 font-mono">{energy}/{maxEnergy}</span>
        </div>
      </div>

      {/* Upgrade hint */}
      {showUpgradeHint && (
        <div className="px-4 pb-2 animate-slide-down">
          <div className="glass rounded-lg p-2 border border-amber-500/20">
            <p className="text-[10px] text-amber-400">
              Каждые 1000 кликов = +1 множитель. Множитель увеличивает доход.
            </p>
          </div>
        </div>
      )}

      {/* Click button area */}
      <div className="flex-1 flex items-center justify-center px-4 py-4">
        <button
          onClick={handleTap}
          disabled={energy < 1}
          className={`relative w-48 h-48 rounded-full flex items-center justify-center transition-all duration-100 select-none ${
            energy < 1 ? 'opacity-50 cursor-not-allowed' : ''
          } ${clickScale ? 'scale-95' : 'scale-100'}`}
          style={{
            background: `radial-gradient(circle at 35% 35%, ${skinColor}dd, ${skinColor}88 40%, ${skinColor}44 70%, ${skinColor}22)`,
            boxShadow: `0 0 60px ${skinColor}44, inset 0 0 40px ${skinColor}22`,
            border: `2px solid ${skinColor}66`,
          }}
        >
          <div className="text-center pointer-events-none">
            <img src={SKIN_IMAGES[currentSkin?.id || 'default'] || '/images/clicker_coin.png'} className="w-24 h-24 object-contain mx-auto mb-1 drop-shadow-lg" alt="" draggable={false} />
            <span className="text-white font-bold text-lg drop-shadow-lg">КЛИК</span>
            <span className="block text-xs text-white/70 mt-0.5">+{1 + upgrades.multitap} IZ / клик</span>
          </div>
        </button>
      </div>

      {/* Upgrades / boosts */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 mb-2">
          <Zap size={14} className="text-amber-400" />
          <h3 className="text-sm font-bold text-slate-200">Улучшения и бусты</h3>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {UPGRADE_DEFS.map(u => {
            const level = upgrades[u.key];
            const cost = upgradeCost(u.base, level);
            const maxed = level >= u.max;
            const Icon = u.icon;
            return (
              <button
                key={u.key}
                onClick={() => buyUpgrade(u.key, u.base, u.max)}
                disabled={maxed || state.currency.iz < cost}
                className="glass rounded-xl p-3 text-left btn-press border border-white/5 disabled:opacity-50"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Icon size={16} className={u.color} />
                  <span className="text-xs font-bold text-slate-200">{u.name}</span>
                </div>
                <p className="text-[10px] text-slate-500">{u.desc}</p>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[10px] text-slate-400">Ур. {level}/{u.max}</span>
                  {maxed ? (
                    <span className="text-[10px] text-emerald-400 font-bold">MAX</span>
                  ) : (
                    <span className="text-[10px] font-mono font-bold text-amber-400 flex items-center gap-1">
                      {cost.toLocaleString()}
                      <img src="/images/icon_iz.png" className="w-3 h-3 object-contain" alt="" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick actions */}
      <div className="px-4 pb-4">
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => onNavigate('cases')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <Package size={20} className="text-violet-400" />
            <span className="text-[10px] text-slate-400">Кейсы</span>
          </button>
          <button onClick={() => onNavigate('tasks')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <ListChecks size={20} className="text-cyan-400" />
            <span className="text-[10px] text-slate-400">Задания</span>
          </button>
          <button onClick={() => onNavigate('shop')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <ShoppingBag size={20} className="text-purple-400" />
            <span className="text-[10px] text-slate-400">Скины</span>
          </button>
          <button onClick={() => onNavigate('casino')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <Swords size={20} className="text-red-400" />
            <span className="text-[10px] text-slate-400">Казино</span>
          </button>
          <button onClick={() => onNavigate('exchange')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <TrendingUp size={20} className="text-emerald-400" />
            <span className="text-[10px] text-slate-400">Обмен</span>
          </button>
          <button onClick={() => onNavigate('payment')} className="glass rounded-xl p-3 flex flex-col items-center gap-1 btn-press">
            <Diamond size={20} className="text-blue-400" />
            <span className="text-[10px] text-slate-400">Пополнить</span>
          </button>
        </div>
      </div>

      {/* Mini Games - Top of footer area */}
      <div className="px-4 pb-20">
        <div className="glass rounded-xl p-3">
          <p className="text-xs text-slate-500 mb-2">Быстрые игры</p>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => onNavigate('casino')} className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/50 border border-white/5 btn-press">
              <img src="/images/icon_roulette.png" className="w-8 h-8 object-contain" alt="" />
              <div className="text-left">
                <span className="text-xs text-slate-300 font-medium">Рулетка</span>
                <span className="block text-[10px] text-slate-500">x2-x36</span>
              </div>
            </button>
            <button onClick={() => onNavigate('casino')} className="flex items-center gap-2 p-2 rounded-lg bg-slate-800/50 border border-white/5 btn-press">
              <img src="/images/icon_slots.png" className="w-8 h-8 object-contain" alt="" />
              <div className="text-left">
                <span className="text-xs text-slate-300 font-medium">Слоты</span>
                <span className="block text-[10px] text-slate-500">x100 max</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
