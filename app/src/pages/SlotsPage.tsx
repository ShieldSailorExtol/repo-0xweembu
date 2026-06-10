import { useState, useCallback, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Minus, Plus, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { notifyBot } from '@/lib/botBridge';

const SYMBOLS = [
  { id: 'wild', image: '/images/slot_wild.png', multiplier: 100, name: 'WILD' },
  { id: 'seven', image: '/images/slot_seven.png', multiplier: 50, name: '7' },
  { id: 'bar', image: '/images/slot_bar.png', multiplier: 30, name: 'BAR' },
  { id: 'bell', image: '/images/slot_bell.png', multiplier: 25, name: 'BELL' },
  { id: 'cherry', image: '/images/slot_cherry.png', multiplier: 15, name: 'CHERRY' },
  { id: 'diamond', image: '/images/slot_diamond.png', multiplier: 10, name: 'DIAMOND' },
  { id: 'watermelon', image: '/images/slot_watermelon.png', multiplier: 8, name: 'MELON' },
  { id: 'lemon', image: '/images/slot_lemon.png', multiplier: 5, name: 'LEMON' },
];

const ALL_SYMBOL_IDS = SYMBOLS.map(s => s.id);

const CELL_PX = 72;
const PAD_COUNT = 22;
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

const PAYLINES = [
  [[0,0], [0,1], [0,2]],
  [[1,0], [1,1], [1,2]],
  [[2,0], [2,1], [2,2]],
  [[0,0], [1,1], [2,2]],
  [[0,2], [1,1], [2,0]],
];

interface Props {
  onBack: () => void;
}

// One vertical reel column that scrolls and decelerates onto its final 3 symbols
function ReelColumn({ finalIds, spinKey, durationMs, winRows }: { finalIds: string[]; spinKey: number; durationMs: number; winRows: number[] }) {
  const strip = useMemo(() => {
    const arr: string[] = [];
    for (let i = 0; i < PAD_COUNT; i++) arr.push(pick(ALL_SYMBOL_IDS));
    arr.push(finalIds[0], finalIds[1], finalIds[2]);
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinKey]);
  const restY = -(strip.length - 3) * CELL_PX;
  return (
    <div className="overflow-hidden rounded-xl bg-slate-800/60 border border-white/5" style={{ height: CELL_PX * 3 }}>
      <motion.div
        key={spinKey}
        initial={{ y: 0 }}
        animate={{ y: restY }}
        transition={{ duration: durationMs / 1000, ease: [0.16, 0.72, 0.18, 1] }}
        className="flex flex-col"
      >
        {strip.map((id, i) => {
          const sym = SYMBOLS.find(s => s.id === id);
          const isFinal = i >= strip.length - 3;
          const isWin = isFinal && winRows.includes(i - (strip.length - 3));
          return (
            <div key={i} style={{ height: CELL_PX }} className={`flex items-center justify-center transition-colors duration-300 ${isWin ? 'bg-amber-500/25' : ''}`}>
              <img src={sym?.image} alt="" draggable={false} className={`w-14 h-14 object-contain ${isWin ? 'scale-110 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]' : ''}`} />
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}

export function SlotsPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [lines, setLines] = useState(5);
  const [reels, setReels] = useState<string[][]>([
    ['cherry', 'bar', 'seven'],
    ['diamond', 'bell', 'cherry'],
    ['bar', 'seven', 'diamond'],
  ]);
  const [spinKey, setSpinKey] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winAmount, setWinAmount] = useState(0);
  const [showWin, setShowWin] = useState(false);
  const [winningLines, setWinningLines] = useState<number[]>([]);
  const [linePulse, setLinePulse] = useState(false);
  const [showPaytable, setShowPaytable] = useState(false);
  const spinRef = useRef(false);

  const totalBet = bet * lines;

  const generateResult = useCallback((): { reels: string[][]; win: number; lines: number[] } => {
    const result: string[][] = [[], [], []];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const rand = Math.random();
        if (rand < 0.02) result[row].push('wild');
        else if (rand < 0.10) result[row].push('seven');
        else if (rand < 0.20) result[row].push('bar');
        else if (rand < 0.30) result[row].push('bell');
        else if (rand < 0.48) result[row].push('cherry');
        else if (rand < 0.65) result[row].push('diamond');
        else if (rand < 0.82) result[row].push('watermelon');
        else result[row].push('lemon');
      }
    }

    let totalWin = 0;
    const winLines: number[] = [];

    for (let lineIdx = 0; lineIdx < Math.min(lines, PAYLINES.length); lineIdx++) {
      const line = PAYLINES[lineIdx];
      const symIds = line.map(([r, c]) => result[r][c]);
      const first = symIds[0];

      // Check for 3 matching or wilds
      const allMatch = symIds.every(s => s === first || s === 'wild' || first === 'wild');
      if (allMatch) {
        const effectiveSymbol = first === 'wild' ? symIds.find(s => s !== 'wild') || 'wild' : first;
        const sym = SYMBOLS.find(s => s.id === effectiveSymbol);
        if (sym) {
          const multiplier = first === 'wild' || symIds.includes('wild') ? sym.multiplier * 2 : sym.multiplier;
          const lineWin = bet * multiplier;
          totalWin += lineWin;
          winLines.push(lineIdx);
        }
      }
    }

    // 2x cherry partial win
    for (let lineIdx = 0; lineIdx < Math.min(lines, PAYLINES.length); lineIdx++) {
      if (winLines.includes(lineIdx)) continue;
      const line = PAYLINES[lineIdx];
      const symIds = line.map(([r, c]) => result[r][c]);
      const cherryCount = symIds.filter(s => s === 'cherry' || s === 'wild').length;
      if (cherryCount >= 2) {
        totalWin += bet * 3;
        winLines.push(lineIdx);
        break;
      }
    }

    return { reels: result, win: totalWin, lines: winLines };
  }, [bet, lines]);

  const spin = useCallback(() => {
    if (spinning || spinRef.current) return;
    if (state.currency.izp < totalBet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: totalBet } });
    setSpinning(true);
    spinRef.current = true;
    setShowWin(false);
    setWinningLines([]);
    setLinePulse(false);
    setSpinKey(k => k + 1);

    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }

    const { reels: finalReels, win, lines: winLines } = generateResult();

    // Play tick sound
    const playTick = () => {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 900 + Math.random() * 400;
        osc.type = 'square';
        gain.gain.value = 0.04;
        osc.start();
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        osc.stop(ctx.currentTime + 0.05);
        setTimeout(() => ctx.close(), 120);
      } catch { /* ignore */ }
    };

    // Set the final symbols up front; columns animate into place with stagger.
    setReels(finalReels);

    setTimeout(playTick, 1300);
    setTimeout(playTick, 1750);
    setTimeout(() => {
      setSpinning(false);
      spinRef.current = false;
      playTick();

      if (win > 0) {
        setWinAmount(win);
        setShowWin(true);
        setWinningLines(winLines);
        setLinePulse(true);
        setTimeout(() => { setLinePulse(false); setShowWin(false); }, 2800);
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: win } });
        dispatch({
          type: 'ADD_CASINO_HISTORY',
          payload: {
            id: `slots_${Date.now()}`,
            game: 'slots',
            bet: totalBet,
            win,
            multiplier: win / totalBet,
            timestamp: Date.now(),
          },
        });
        if ((window as any).Telegram?.WebApp?.HapticFeedback) {
          (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
        if (win >= totalBet * 10) {
          notifyBot('slot_win', { amount: win, multiplier: (win / totalBet).toFixed(2) });
        }
      } else {
        dispatch({
          type: 'ADD_CASINO_HISTORY',
          payload: {
            id: `slots_${Date.now()}`,
            game: 'slots',
            bet: totalBet,
            win: 0,
            multiplier: 0,
            timestamp: Date.now(),
          },
        });
      }
    }, 2250);
  }, [spinning, state.currency.izp, totalBet, dispatch, generateResult]);

  return (
    <div className="flex flex-col min-h-full">
      <style>{`
        @keyframes reel-spin {
          0% { transform: translateY(0); }
          100% { transform: translateY(-50%); }
        }
        .animate-reel-spin {
          animation: reel-spin 0.3s linear infinite;
        }
        @keyframes win-pulse {
          0%, 100% { box-shadow: 0 0 5px rgba(251,191,36,0.2); }
          50% { box-shadow: 0 0 25px rgba(251,191,36,0.6); }
        }
        .animate-pulse-win {
          animation: win-pulse 0.6s ease-in-out infinite;
        }
        @keyframes slide-down {
          from { transform: translateY(-20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .animate-slide-down {
          animation: slide-down 0.3s ease-out;
        }
      `}</style>

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-gold flex items-center gap-2">
            <img src="/images/icon_slots.png" className="w-6 h-6 object-contain" alt="" /> Слоты
          </h1>
          <p className="text-[10px] text-slate-500">3x3 классические слоты с барабанами</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Reels Display */}
      <div className="px-4 py-4">
        <div className="glass rounded-2xl p-4 relative overflow-hidden border border-violet-500/20">
          <div className="absolute inset-0 bg-gradient-to-b from-violet-900/10 to-transparent pointer-events-none" />

          {/* Win overlay */}
          {showWin && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-slide-down">
              <div className="text-center">
                <div className="text-3xl mb-2">BIG WIN!</div>
                <div className="text-3xl font-bold text-gradient-gold font-mono flex items-center justify-center gap-2">
                  +{winAmount}
                  <img src="/images/icon_izp.png" className="w-6 h-6 object-contain" alt="" />
                </div>
                <div className="text-sm text-green-400 mt-1">x{(winAmount / totalBet).toFixed(1)} множитель</div>
              </div>
            </div>
          )}

          {/* 3x3 Grid */}
          <div className="relative z-10 grid grid-cols-3 gap-2">
            {winningLines.length > 0 && linePulse && (
              <svg className="absolute inset-0 z-20 pointer-events-none" style={{ width: '100%', height: '100%' }}>
                {winningLines.map((lineIdx: number) => {
                  const line = PAYLINES[lineIdx];
                  const points = line.map(([r, c]) => {
                    const cellW = 100 / 3;
                    const cellH = 100 / 3;
                    return `${c * cellW + cellW / 2},${r * cellH + cellH / 2}`;
                  }).join(' ');
                  return (
                    <polyline
                      key={lineIdx}
                      points={points}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.8"
                    >
                      <animate attributeName="opacity" values="0.4;1;0.4" dur="0.6s" repeatCount="indefinite" />
                    </polyline>
                  );
                })}
              </svg>
            )}
            {[0, 1, 2].map((col) => {
              const finalIds = [reels[0][col], reels[1][col], reels[2][col]];
              const winRows = linePulse
                ? [0, 1, 2].filter(row => winningLines.some(li => PAYLINES[li].some(([r, c]) => r === row && c === col)))
                : [];
              return (
                <ReelColumn
                  key={col}
                  finalIds={finalIds}
                  spinKey={spinKey}
                  durationMs={1300 + col * 450}
                  winRows={winRows}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Bet Controls */}
      <div className="px-4 pb-3">
        <div className="glass rounded-xl p-3 space-y-3">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Ставка на линию</span>
              <span className="font-mono text-sm text-amber-400 font-bold flex items-center gap-1">
                {bet} <img src="/images/icon_izp.png" className="w-3 h-3 object-contain" alt="" />
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => setBet(Math.max(1, bet - 1))} className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center btn-press">
                <Minus size={16} className="text-slate-400" />
              </button>
              <input type="range" min={1} max={100} value={bet} onChange={e => setBet(Number(e.target.value))}
                className="flex-1 h-2 bg-slate-700 rounded-full appearance-none cursor-pointer accent-violet-500" />
              <button onClick={() => setBet(Math.min(100, bet + 1))} className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center btn-press">
                <Plus size={16} className="text-slate-400" />
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Линий</span>
              <span className="font-mono text-sm text-violet-300 font-bold">{lines}</span>
            </div>
            <div className="flex gap-2">
              {[1, 3, 5].map(n => (
                <button key={n} onClick={() => setLines(n)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all btn-press ${
                    lines === n ? 'gradient-primary text-white' : 'bg-slate-800 text-slate-400'
                  }`}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <span className="text-xs text-slate-400">Общая ставка</span>
            <span className="font-mono text-lg text-amber-400 font-bold flex items-center gap-1">
              {totalBet} <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
            </span>
          </div>
        </div>
      </div>

      {/* Spin Button */}
      <div className="px-4 pb-3">
        <button onClick={spin} disabled={spinning || state.currency.izp < totalBet}
          className={`w-full py-4 rounded-2xl font-bold text-lg transition-all btn-press ${
            spinning ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
            : state.currency.izp < totalBet ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
            : 'gradient-gold text-slate-900 shadow-lg shadow-amber-500/20'
          }`}>
          {spinning ? (
            <span className="flex items-center justify-center gap-2">
              <span className="animate-spin">⚡</span> Крутим барабаны...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <img src="/images/icon_slots.png" className="w-5 h-5 object-contain" alt="" />
              КРУТИТЬ ЗА {totalBet}
              <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
            </span>
          )}
        </button>
      </div>

      {/* Paytable */}
      <div className="px-4 pb-6">
        <button onClick={() => setShowPaytable(!showPaytable)} className="flex items-center gap-2 text-xs text-slate-400 mx-auto btn-press">
          <Info size={14} /> <span>Таблица выплат</span>
          {showPaytable ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>

        {showPaytable && (
          <div className="mt-3 glass rounded-xl p-3 space-y-2 animate-slide-down">
            {SYMBOLS.map((s) => (
              <div key={s.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img src={s.image} alt={s.name} className="w-8 h-8 object-contain" draggable={false} />
                  <span className="text-xs text-slate-300">3x {s.name}</span>
                </div>
                <span className="font-mono text-xs text-amber-400">x{s.multiplier}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-1 border-t border-white/5">
              <span className="text-xs text-slate-300">2x CHERRY (частичный)</span>
              <span className="font-mono text-xs text-amber-400">x3</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
