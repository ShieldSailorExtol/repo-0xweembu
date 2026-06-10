import { useState, useCallback, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Zap, Rocket, TrendingUp } from 'lucide-react';
import { notifyBot } from '@/lib/botBridge';

interface Props {
  onBack: () => void;
}

type GamePhase = 'waiting' | 'running' | 'crashed';

interface Bet {
  id: string;
  name: string;
  color: string;
  amount: number;
  target: number | null; // auto cash-out multiplier; null = manual / "ride"
  cashedAt: number | null;
  isPlayer: boolean;
}

const BOT_NAMES = [
  'CryptoKing', 'Алекс', 'LuckyOne', 'Мария', 'ProGamer', 'Дмитрий', 'NeoX',
  'Ева', 'Shadow', 'Иван', 'Voltage', 'Лиза', 'Phoenix', 'Артём', 'Znae4ka',
  'Глеб', 'Misha777', 'Кира', 'Danya', 'Соня',
];
const BOT_COLORS = ['#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#3b82f6', '#a855f7'];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const rocketImg = new Image();
rocketImg.src = '/images/crash_raketa.png';

function makeBotBets(): Bet[] {
  const count = 5 + Math.floor(Math.random() * 7);
  const used = new Set<string>();
  const bets: Bet[] = [];
  for (let i = 0; i < count; i++) {
    let name = pick(BOT_NAMES);
    let guard = 0;
    while (used.has(name) && guard++ < 10) name = pick(BOT_NAMES);
    used.add(name);
    bets.push({
      id: `bot_${i}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      color: pick(BOT_COLORS),
      amount: [10, 25, 50, 100, 250, 500, 1000][Math.floor(Math.random() * 7)],
      target: Math.round((1.2 + Math.random() * 6) * 100) / 100,
      cashedAt: null,
      isPlayer: false,
    });
  }
  return bets;
}

export function CrashPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [phase, setPhase] = useState<GamePhase>('waiting');
  const [multiplier, setMultiplier] = useState(1.0);
  const [betAmount, setBetAmount] = useState(10);
  const [hasBet, setHasBet] = useState(false);
  const [hasCashedOut, setHasCashedOut] = useState(false);
  const [cashOutMultiplier, setCashOutMultiplier] = useState(0);
  const [crashPoint, setCrashPoint] = useState(0);
  const [history, setHistory] = useState<number[]>([1.5, 2.3, 1.1, 4.5, 1.8, 3.2, 1.0, 6.7, 2.1, 1.4]);
  const [countdown, setCountdown] = useState(5);
  const [autoCashout, setAutoCashout] = useState<number | null>(null);
  const [bets, setBets] = useState<Bet[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  // ── Refs mirror state for use inside the animation loop (avoids stale closures) ──
  const phaseRef = useRef<GamePhase>('waiting');
  const crashPointRef = useRef(0);
  const hasBetRef = useRef(false);
  const hasCashedOutRef = useRef(false);
  const betAmountRef = useRef(10);
  const autoCashoutRef = useRef<number | null>(null);
  const multiplierRef = useRef(1.0);
  const betsRef = useRef<Bet[]>([]);

  useEffect(() => { betAmountRef.current = betAmount; }, [betAmount]);
  useEffect(() => { autoCashoutRef.current = autoCashout; }, [autoCashout]);

  const setBetsSynced = useCallback((updater: (prev: Bet[]) => Bet[]) => {
    setBets(prev => {
      const next = updater(prev);
      betsRef.current = next;
      return next;
    });
  }, []);

  const haptic = (kind: 'light' | 'success' | 'error') => {
    const tg = (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: { impactOccurred: (s: string) => void; notificationOccurred: (s: string) => void } } } }).Telegram?.WebApp?.HapticFeedback;
    if (!tg) return;
    if (kind === 'light') tg.impactOccurred('light');
    else tg.notificationOccurred(kind);
  };

  const generateCrashPoint = useCallback(() => {
    const r = Math.random();
    const point = Math.max(1, 0.96 / (1 - r * 0.99));
    return Math.min(parseFloat(point.toFixed(2)), 100);
  }, []);

  const multiplierAt = (elapsedSec: number) => Math.pow(Math.E, 0.06 * elapsedSec);

  const drawGraph = useCallback((m: number, crashed: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.lineWidth = 1;
    [1, 2, 5, 10, 20].forEach(gm => {
      const gy = h - (Math.log(gm) / Math.log(25)) * h * 0.82;
      if (gy > 4 && gy < h) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.setLineDash([4, 4]);
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.font = '10px monospace';
        ctx.fillText(`${gm}x`, 5, gy - 3);
      }
    });

    // Curve up to current multiplier
    const accent = crashed ? '#ef4444' : '#22d3ee';
    const maxM = Math.max(2, Math.min(25, m * 1.15));
    const yOf = (mm: number) => h - (Math.log(Math.min(mm, 25)) / Math.log(25)) * h * 0.82;
    const steps = 60;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const mm = 1 + (m - 1) * (i / steps);
      const tx = (Math.log(mm) / Math.log(maxM)) * w;
      const ty = yOf(mm);
      if (i === 0) ctx.moveTo(0, h);
      ctx.lineTo(isFinite(tx) ? tx : 0, ty);
    }
    // fill
    const lastX = (Math.log(m) / Math.log(maxM)) * w;
    ctx.lineTo(isFinite(lastX) ? lastX : 0, h);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, crashed ? 'rgba(239,68,68,0.25)' : 'rgba(34,211,238,0.22)');
    grad.addColorStop(1, 'rgba(34,211,238,0.01)');
    ctx.fillStyle = grad;
    ctx.fill();

    // stroke line
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const mm = 1 + (m - 1) * (i / steps);
      const tx = (Math.log(mm) / Math.log(maxM)) * w;
      const ty = yOf(mm);
      if (i === 0) ctx.moveTo(0, yOf(1));
      else ctx.lineTo(isFinite(tx) ? tx : 0, ty);
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 14;
    ctx.shadowColor = crashed ? 'rgba(239,68,68,0.6)' : 'rgba(34,211,238,0.6)';
    ctx.stroke();
    ctx.shadowBlur = 0;

    // rocket at the tip
    if (!crashed) {
      const tipX = Math.min(isFinite(lastX) ? lastX : 0, w - 4);
      const tipY = yOf(m);
      if (rocketImg.complete && rocketImg.naturalWidth > 0) {
        const size = 36;
        const prevY = yOf(Math.max(1, m * 0.97));
        const angle = Math.atan2(tipY - prevY, 6) ;
        ctx.save();
        ctx.translate(tipX, tipY);
        ctx.rotate(angle + Math.PI / 4);
        ctx.shadowBlur = 18;
        ctx.shadowColor = accent;
        ctx.drawImage(rocketImg, -size / 2, -size / 2, size, size);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 16;
        ctx.shadowColor = accent;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }, []);

  // ── Single loop driving the whole round lifecycle ──
  const loop = useCallback(() => {
    const now = Date.now();
    if (phaseRef.current === 'running') {
      const elapsed = (now - startTimeRef.current) / 1000;
      const m = multiplierAt(elapsed);
      const rounded = Math.floor(m * 100) / 100;
      multiplierRef.current = rounded;
      setMultiplier(rounded);

      // Bots cash out when they reach their target
      let changed = false;
      const next = betsRef.current.map(b => {
        if (!b.isPlayer && b.cashedAt === null && b.target !== null && rounded >= b.target) {
          changed = true;
          return { ...b, cashedAt: b.target };
        }
        return b;
      });
      if (changed) setBetsSynced(() => next);

      // Player auto cash-out
      if (autoCashoutRef.current && hasBetRef.current && !hasCashedOutRef.current && rounded >= autoCashoutRef.current) {
        doCashOut(autoCashoutRef.current, true);
      }

      drawGraph(rounded, false);

      if (m >= crashPointRef.current) {
        const cp = crashPointRef.current;
        multiplierRef.current = cp;
        setMultiplier(cp);
        phaseRef.current = 'crashed';
        setPhase('crashed');
        setHistory(prev => [cp, ...prev].slice(0, 20));
        drawGraph(cp, true);

        // Player loss record
        if (hasBetRef.current && !hasCashedOutRef.current) {
          haptic('error');
          dispatch({
            type: 'ADD_CASINO_HISTORY',
            payload: { id: `crash_${now}`, game: 'crash', bet: betAmountRef.current, win: 0, multiplier: cp, timestamp: now },
          });
        }
        // Mark un-cashed bots as busted
        setBetsSynced(prev => prev.map(b => (b.cashedAt === null ? { ...b, cashedAt: null } : b)));

        window.setTimeout(() => startRound(), 2600);
        rafRef.current = null;
        return;
      }
    }
    rafRef.current = requestAnimationFrame(loop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawGraph, dispatch, setBetsSynced]);

  const doCashOut = useCallback((m: number, auto: boolean) => {
    if (!hasBetRef.current || hasCashedOutRef.current) return;
    hasCashedOutRef.current = true;
    setHasCashedOut(true);
    setCashOutMultiplier(m);
    const win = Math.floor(betAmountRef.current * m);
    dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: win } });
    dispatch({
      type: 'ADD_CASINO_HISTORY',
      payload: { id: `crash_${Date.now()}`, game: 'crash', bet: betAmountRef.current, win, multiplier: m, timestamp: Date.now() },
    });
    dispatch({ type: 'SET_TOAST', payload: { message: `${auto ? 'Авто-вывод' : 'Вывод'} x${m.toFixed(2)} · +${win} 💎`, type: 'success' } });
    if (m >= 2) notifyBot('crash_cashout', { multiplier: m.toFixed(2), amount: win });
    haptic('success');
    setBetsSynced(prev => prev.map(b => (b.isPlayer && b.cashedAt === null ? { ...b, cashedAt: m } : b)));
     
  }, [dispatch, setBetsSynced]);

  const startRound = useCallback(() => {
    const cp = generateCrashPoint();
    crashPointRef.current = cp;
    setCrashPoint(cp);
    multiplierRef.current = 1.0;
    setMultiplier(1.0);
    hasBetRef.current = false;
    hasCashedOutRef.current = false;
    setHasBet(false);
    setHasCashedOut(false);
    setCashOutMultiplier(0);
    phaseRef.current = 'waiting';
    setPhase('waiting');
    setBetsSynced(() => makeBotBets());
    drawGraph(1, false);

    let cd = 5;
    setCountdown(cd);
    const cdInterval = window.setInterval(() => {
      cd -= 1;
      setCountdown(cd);
      // occasional late bets join during countdown
      if (cd > 0 && Math.random() < 0.6) {
        setBetsSynced(prev => prev.length > 16 ? prev : [...prev, ...makeBotBets().slice(0, 1)]);
      }
      if (cd <= 0) {
        window.clearInterval(cdInterval);
        phaseRef.current = 'running';
        setPhase('running');
        startTimeRef.current = Date.now();
        haptic('light');
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(loop);
      }
    }, 1000);
     
  }, [generateCrashPoint, drawGraph, loop, setBetsSynced]);

  const placeBet = () => {
    if (phaseRef.current !== 'waiting' || hasBetRef.current) return;
    if (state.currency.izp < betAmount) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }
    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: betAmount } });
    hasBetRef.current = true;
    setHasBet(true);
    haptic('light');
    setBetsSynced(prev => [
      { id: `player_${Date.now()}`, name: 'Вы', color: '#facc15', amount: betAmount, target: autoCashout, cashedAt: null, isPlayer: true },
      ...prev,
    ]);
  };

  const manualCashOut = () => {
    if (phaseRef.current !== 'running') return;
    doCashOut(multiplierRef.current, false);
  };

  useEffect(() => {
    startRound();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedBets = [...bets].sort((a, b) => {
    if (a.isPlayer) return -1;
    if (b.isPlayer) return 1;
    return b.amount - a.amount;
  });
  const totalPot = bets.reduce((s, b) => s + b.amount, 0);

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-1.5"><Rocket size={18} className="text-cyan-400" /> Краш</h1>
          <p className="text-[10px] text-slate-500">Успей вывести до краша!</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5">
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp.toLocaleString('ru-RU')} 💎</span>
        </div>
      </div>

      {/* Multiplier + graph */}
      <div className="px-4 py-1 text-center">
        <motion.div
          key={phase}
          animate={phase === 'crashed' ? { scale: [1, 1.12, 1], x: [0, -6, 6, -4, 0] } : { scale: 1 }}
          transition={{ duration: 0.5 }}
          className={`font-mono text-6xl font-black tracking-tight ${
            phase === 'crashed' ? 'text-red-500' : phase === 'running' ? 'text-cyan-300' : 'text-slate-500'
          }`}
          style={{ textShadow: phase === 'running' ? '0 0 34px rgba(34,211,238,0.55)' : phase === 'crashed' ? '0 0 34px rgba(239,68,68,0.55)' : 'none' }}
        >
          {multiplier.toFixed(2)}x
        </motion.div>
        <div className="h-5">
          {phase === 'waiting' && <div className="text-sm text-slate-400">Старт через {countdown}с · ставки открыты</div>}
          {phase === 'crashed' && <div className="text-sm text-red-400 font-semibold animate-pulse">КРАШ на {crashPoint.toFixed(2)}x</div>}
          {phase === 'running' && hasCashedOut && <div className="text-sm text-green-400">Вы вывели x{cashOutMultiplier.toFixed(2)} · +{Math.floor(betAmount * cashOutMultiplier)} 💎</div>}
        </div>
      </div>

      <div className="px-4 py-2">
        <div className="glass rounded-2xl p-1 overflow-hidden relative">
          <canvas ref={canvasRef} width={350} height={190} className="w-full h-48 rounded-xl" />
          <div className="absolute top-2 right-3 flex items-center gap-1 text-[10px] text-slate-400 bg-black/30 rounded-full px-2 py-0.5">
            <TrendingUp size={11} /> банк {totalPot.toLocaleString('ru-RU')} 💎
          </div>
        </div>
      </div>

      {/* History */}
      <div className="px-4 py-1">
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar">
          {history.map((h, i) => (
            <div key={i} className={`shrink-0 px-2 py-1 rounded-lg text-[11px] font-mono font-bold ${h >= 2 ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
              {h.toFixed(2)}x
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 py-2 space-y-3">
        <div className="glass rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-400">Сумма ставки</span>
            <span className="font-mono text-sm text-amber-400 font-bold">{betAmount} 💎</span>
          </div>
          <input
            type="range" min={1} max={Math.max(1, Math.min(1000, state.currency.izp))} value={betAmount}
            onChange={e => setBetAmount(Number(e.target.value))} disabled={hasBet}
            className="w-full h-2 bg-slate-700 rounded-full appearance-none cursor-pointer accent-cyan-500 disabled:opacity-50"
          />
          <div className="flex gap-2 mt-2">
            {[10, 50, 100, 500].map(a => (
              <button key={a} onClick={() => setBetAmount(a)} disabled={hasBet} className="flex-1 py-1.5 rounded-lg bg-slate-800 text-[11px] text-slate-300 font-medium disabled:opacity-50 btn-press">{a}</button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoCashout(autoCashout ? null : 2.0)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all btn-press ${autoCashout ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'bg-slate-800 text-slate-400'}`}
          >
            <Zap size={14} /> Авто-вывод
          </button>
          {autoCashout != null && (
            <input type="number" value={autoCashout} onChange={e => setAutoCashout(Math.max(1.01, Number(e.target.value)))} step={0.1} min={1.01}
              className="w-20 bg-slate-800 rounded-lg px-2 py-2 text-xs font-mono text-cyan-400 text-center border border-white/10" />
          )}
          {autoCashout != null && <span className="text-[10px] text-slate-500">x</span>}
        </div>

        {phase === 'waiting' && !hasBet && (
          <button onClick={placeBet} disabled={state.currency.izp < betAmount}
            className="w-full py-4 rounded-2xl font-bold text-lg transition-all btn-press gradient-gold text-slate-900 disabled:opacity-40 disabled:grayscale">
            Поставить {betAmount} 💎
          </button>
        )}
        {phase === 'waiting' && hasBet && (
          <button disabled className="w-full py-4 rounded-2xl font-bold text-lg bg-slate-800 text-slate-400">Ставка принята · ждём старт…</button>
        )}
        {phase === 'running' && hasBet && !hasCashedOut && (
          <button onClick={manualCashOut} className="w-full py-4 rounded-2xl font-bold text-lg btn-press bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30 animate-pulse">
            Забрать {Math.floor(betAmount * multiplier)} 💎 (x{multiplier.toFixed(2)})
          </button>
        )}
        {phase === 'running' && (!hasBet || hasCashedOut) && (
          <button disabled className="w-full py-4 rounded-2xl font-bold text-lg bg-slate-800 text-slate-500">
            {hasCashedOut ? 'Выведено ✓' : 'Раунд идёт · ждите следующий'}
          </button>
        )}
        {phase === 'crashed' && (
          <button disabled className="w-full py-4 rounded-2xl font-bold text-lg bg-red-500/15 text-red-400">Краш! Новый раунд скоро…</button>
        )}
      </div>

      {/* Live bets list — every bet animates in, not just the first */}
      <div className="px-4 py-2 pb-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-slate-400">Ставки игроков</h3>
          <span className="text-[10px] text-slate-500">{bets.length} в раунде</span>
        </div>
        <div className="glass rounded-xl divide-y divide-white/5 overflow-hidden">
          <AnimatePresence initial={false}>
            {sortedBets.map(b => (
              <motion.div
                key={b.id}
                layout
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className={`flex items-center gap-2 px-3 py-2 ${b.isPlayer ? 'bg-amber-400/10' : ''}`}
              >
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ background: b.color }}>
                  {b.name.slice(0, 1).toUpperCase()}
                </span>
                <span className={`text-xs font-medium truncate ${b.isPlayer ? 'text-amber-300' : 'text-slate-300'}`}>{b.name}</span>
                <span className="ml-auto font-mono text-xs text-slate-400">{b.amount} 💎</span>
                <span className="w-[68px] text-right">
                  {b.cashedAt != null ? (
                    <span className="font-mono text-xs font-bold text-green-400">x{b.cashedAt.toFixed(2)}</span>
                  ) : phase === 'crashed' ? (
                    <span className="font-mono text-xs font-bold text-red-400">проигр.</span>
                  ) : phase === 'running' ? (
                    <span className="font-mono text-[11px] text-cyan-400/80">в игре…</span>
                  ) : (
                    <span className="font-mono text-[11px] text-slate-500">ждёт</span>
                  )}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
