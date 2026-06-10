import { useState, useCallback } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft } from 'lucide-react';

interface Props {
  onBack: () => void;
}

export function DicePage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [targetNumber, setTargetNumber] = useState(50);
  const [isOver, setIsOver] = useState(true);
  const [isRolling, setIsRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [winAmount, setWinAmount] = useState(0);
  const [dice1, setDice1] = useState(1);
  const [dice2, setDice2] = useState(1);
  const [history, setHistory] = useState<{ roll: number; win: boolean }[]>([]);

  // Calculate multiplier based on target
  const getMultiplier = useCallback(() => {
    if (isOver) {
      return parseFloat((95 / (100 - targetNumber)).toFixed(2));
    }
    return parseFloat((95 / targetNumber).toFixed(2));
  }, [isOver, targetNumber]);

  const winChance = isOver ? 100 - targetNumber : targetNumber;
  const multiplier = getMultiplier();
  const potentialWin = bet * multiplier;

  const roll = useCallback(() => {
    if (isRolling) return;
    if (state.currency.izp < bet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: bet } });
    setIsRolling(true);
    setShowResult(false);
    setResult(null);

    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }

    // Animate dice
    let rolls = 0;
    const rollInterval = setInterval(() => {
      setDice1(Math.floor(Math.random() * 6) + 1);
      setDice2(Math.floor(Math.random() * 6) + 1);
      rolls++;
      if (rolls >= 10) {
        clearInterval(rollInterval);
        finalizeRoll();
      }
    }, 80);

    const finalizeRoll = () => {
      // Generate result (1-100)
      const roll = Math.floor(Math.random() * 100) + 1;
      setResult(roll);
      setDice1(Math.floor(Math.random() * 6) + 1);
      setDice2(Math.floor(Math.random() * 6) + 1);

      const won = isOver ? roll > targetNumber : roll < targetNumber;
      const win = won ? bet * multiplier : 0;
      setWinAmount(win);
      setShowResult(true);
      setIsRolling(false);

      if (won) {
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: win } });
      }

      dispatch({
        type: 'ADD_CASINO_HISTORY',
        payload: {
          id: `dice_${Date.now()}`,
          game: 'dice',
          bet,
          win,
          multiplier: won ? multiplier : 0,
          timestamp: Date.now(),
        },
      });

      setHistory(prev => [{ roll, win: won }, ...prev].slice(0, 15));

      if ((window as any).Telegram?.WebApp?.HapticFeedback) {
        (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred(won ? 'success' : 'error');
      }
    };
  }, [isRolling, state.currency.izp, bet, isOver, targetNumber, multiplier, dispatch]);

  // Dice dots rendering
  const renderDiceFace = (value: number) => {
    const dots: Record<number, string[]> = {
      1: ['center'],
      2: ['top-left', 'bottom-right'],
      3: ['top-left', 'center', 'bottom-right'],
      4: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      5: ['top-left', 'top-right', 'center', 'bottom-left', 'bottom-right'],
      6: ['top-left', 'top-right', 'middle-left', 'middle-right', 'bottom-left', 'bottom-right'],
    };

    const positions: Record<string, string> = {
      'top-left': 'top-2 left-2',
      'top-right': 'top-2 right-2',
      'middle-left': 'top-1/2 left-2 -translate-y-1/2',
      'middle-right': 'top-1/2 right-2 -translate-y-1/2',
      'center': 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
      'bottom-left': 'bottom-2 left-2',
      'bottom-right': 'bottom-2 right-2',
    };

    return (
      <div className="relative w-16 h-16 rounded-xl bg-white shadow-lg shadow-white/10 flex items-center justify-center">
        {dots[value]?.map((pos) => (
          <div
            key={pos}
            className={`absolute w-3 h-3 rounded-full bg-slate-900 ${positions[pos]}`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-slate-100">🎲 Дайс</h1>
          <p className="text-[10px] text-slate-500">Больше или меньше?</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5">
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp} 💎</span>
        </div>
      </div>

      {/* Dice Display */}
      <div className="px-4 py-4">
        <div className="glass rounded-2xl p-6 flex items-center justify-center gap-6">
          <div className={isRolling ? 'animate-bounce' : ''} style={{ animationDuration: '0.3s' }}>
            {renderDiceFace(dice1)}
          </div>
          <div className={isRolling ? 'animate-bounce' : ''} style={{ animationDuration: '0.3s', animationDelay: '0.1s' }}>
            {renderDiceFace(dice2)}
          </div>
        </div>
      </div>

      {/* Result */}
      {showResult && result !== null && (
        <div className="px-4 pb-3">
          <div className={`rounded-xl p-4 text-center ${winAmount > 0 ? 'bg-green-500/10 border border-green-500/30' : 'bg-red-500/10 border border-red-500/30'}`}>
            <div className="font-mono text-4xl font-bold text-slate-100 mb-1">{result}</div>
            <div className="text-xs text-slate-400 mb-2">
              Цель: {isOver ? '>' : '<'} {targetNumber}
            </div>
            {winAmount > 0 ? (
              <div className="font-mono text-xl text-green-400 font-bold">+{winAmount.toFixed(0)} 💎</div>
            ) : (
              <div className="text-sm text-red-400">Проигрыш</div>
            )}
          </div>
        </div>
      )}

      {/* Over/Under Toggle */}
      <div className="px-4 pb-3">
        <div className="glass rounded-xl p-1 flex">
          <button
            onClick={() => setIsOver(false)}
            className={`flex-1 py-3 rounded-lg text-sm font-semibold transition-all btn-press ${
              !isOver ? 'gradient-primary text-white' : 'text-slate-400'
            }`}
          >
            МЕНЬШЕ
          </button>
          <button
            onClick={() => setIsOver(true)}
            className={`flex-1 py-3 rounded-lg text-sm font-semibold transition-all btn-press ${
              isOver ? 'gradient-primary text-white' : 'text-slate-400'
            }`}
          >
            БОЛЬШЕ
          </button>
        </div>
      </div>

      {/* Slider */}
      <div className="px-4 pb-3">
        <div className="glass rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-400">Целевое число</span>
            <span className="font-mono text-lg text-cyan-400 font-bold">{targetNumber}</span>
          </div>
          <input
            type="range"
            min={2}
            max={98}
            value={targetNumber}
            onChange={e => setTargetNumber(Number(e.target.value))}
            disabled={isRolling}
            className="w-full h-3 rounded-full appearance-none cursor-pointer disabled:opacity-50"
            style={{
              background: `linear-gradient(to right, ${isOver ? '#ef4444' : '#22c55e'} 0%, ${isOver ? '#ef4444' : '#22c55e'} ${targetNumber}%, ${isOver ? '#22c55e' : '#ef4444'} ${targetNumber}%, ${isOver ? '#22c55e' : '#ef4444'} 100%)`,
            }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-slate-500">1</span>
            <span className="text-[10px] text-slate-500">50</span>
            <span className="text-[10px] text-slate-500">99</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="px-4 pb-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-500 mb-1">Множитель</div>
            <div className="font-mono text-lg text-violet-300 font-bold">{multiplier}x</div>
          </div>
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-500 mb-1">Шанс победы</div>
            <div className="font-mono text-lg text-cyan-300 font-bold">{winChance}%</div>
          </div>
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-[10px] text-slate-500 mb-1">Потенциал</div>
            <div className="font-mono text-lg text-green-300 font-bold">{potentialWin.toFixed(0)}</div>
          </div>
        </div>
      </div>

      {/* Bet & Roll */}
      <div className="px-4 py-3 space-y-3">
        <div className="glass rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Ставка</span>
            <span className="font-mono text-sm text-amber-400 font-bold">{bet} 💎</span>
          </div>
          <input
            type="range"
            min={1}
            max={Math.min(1000, state.currency.izp)}
            value={bet}
            onChange={e => setBet(Number(e.target.value))}
            disabled={isRolling}
            className="w-full h-2 bg-slate-700 rounded-full appearance-none cursor-pointer accent-violet-500 disabled:opacity-50 mt-2"
          />
        </div>

        <button
          onClick={roll}
          disabled={isRolling || state.currency.izp < bet}
          className={`w-full py-4 rounded-2xl font-bold text-lg transition-all btn-press ${
            isRolling
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : state.currency.izp < bet
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
              : 'gradient-gold text-slate-900 neon-glow-gold'
          }`}
        >
          {isRolling ? '🎲 Крутим...' : `🎲 БРОСИТЬ ЗА ${bet} 💎`}
        </button>
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="px-4 pb-6">
          <h3 className="text-xs text-slate-400 mb-2">История</h3>
          <div className="flex gap-2 overflow-x-auto hide-scrollbar">
            {history.map((h, i) => (
              <div
                key={i}
                className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center font-mono text-xs font-bold ${
                  h.win ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                }`}
              >
                {h.roll}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
