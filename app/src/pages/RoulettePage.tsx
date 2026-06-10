import { useState, useCallback, useRef, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, RotateCcw } from 'lucide-react';

const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const NUMBERS = Array.from({ length: 37 }, (_, i) => i); // 0-36

interface Props {
  onBack: () => void;
}

export function RoulettePage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [ballRotation, setBallRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [showWin, setShowWin] = useState(false);
  const [winAmount, setWinAmount] = useState(0);
  const [selectedBets, setSelectedBets] = useState<{ type: string; value: string | number; payout: number }[]>([]);
  const [lastResults, setLastResults] = useState<number[]>([]);
  const spinRef = useRef(false);
  const animRef = useRef<number | null>(null);

  const getNumberColor = (n: number) => {
    if (n === 0) return 'bg-green-600 text-white';
    return RED_NUMBERS.has(n) ? 'bg-red-600 text-white' : 'bg-gray-900 text-white';
  };

  const isRed = (n: number) => n !== 0 && RED_NUMBERS.has(n);

  const getSectorAngle = (n: number) => (360 / 37) * n;

  const placeBet = useCallback((type: string, value: string | number, payout: number) => {
    if (spinning || spinRef.current) return;
    const existingIdx = selectedBets.findIndex(b => b.type === type && b.value === value);
    if (existingIdx >= 0) {
      setSelectedBets(prev => prev.filter((_, i) => i !== existingIdx));
    } else {
      setSelectedBets(prev => [...prev, { type, value, payout }]);
    }
  }, [spinning]);

  const clearBets = useCallback(() => {
    if (spinning) return;
    setSelectedBets([]);
  }, [spinning]);

  const totalBet = selectedBets.length * bet;

  const spin = useCallback(() => {
    if (spinning || spinRef.current) return;
    if (selectedBets.length === 0) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Сделайте ставку!', type: 'error' } });
      return;
    }
    if (state.currency.izp < totalBet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: totalBet } });
    setSpinning(true);
    spinRef.current = true;
    setShowWin(false);
    setResult(null);

    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }

    // Generate random result
    const winningNumber = Math.floor(Math.random() * 37);

    // Calculate target rotation
    const sectorAngle = getSectorAngle(winningNumber);
    const targetRotation = 360 * 5 + (360 - sectorAngle) + Math.random() * (360 / 37);
    const ballTargetRotation = 360 * 8 + (360 - sectorAngle) + Math.random() * (360 / 37);

    // Animate wheel
    const duration = 5000;
    const startTime = performance.now();
    const startRotation = wheelRotation;
    const startBallRotation = ballRotation;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);

      setWheelRotation(startRotation + (targetRotation - startRotation) * eased);
      setBallRotation(startBallRotation + (ballTargetRotation - startBallRotation) * eased);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setTimeout(() => {
          setSpinning(false);
          spinRef.current = false;
          setResult(winningNumber);

          // Calculate wins
          let totalWin = 0;
          selectedBets.forEach(sb => {
            let won = false;
            if (sb.type === 'number' && sb.value === winningNumber) won = true;
            if (sb.type === 'color') {
              if (sb.value === 'red' && isRed(winningNumber)) won = true;
              if (sb.value === 'black' && winningNumber !== 0 && !isRed(winningNumber)) won = true;
            }
            if (sb.type === 'evenodd') {
              if (sb.value === 'even' && winningNumber !== 0 && winningNumber % 2 === 0) won = true;
              if (sb.value === 'odd' && winningNumber !== 0 && winningNumber % 2 === 1) won = true;
            }
            if (sb.type === 'range') {
              if (sb.value === '1-18' && winningNumber >= 1 && winningNumber <= 18) won = true;
              if (sb.value === '19-36' && winningNumber >= 19 && winningNumber <= 36) won = true;
            }
            if (won) {
              totalWin += bet * sb.payout;
            }
          });

          if (totalWin > 0) {
            setWinAmount(totalWin);
            setShowWin(true);
            dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: totalWin } });
            if ((window as any).Telegram?.WebApp?.HapticFeedback) {
              (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred('success');
            }
          }

          setLastResults(prev => [winningNumber, ...prev].slice(0, 10));
          dispatch({
            type: 'ADD_CASINO_HISTORY',
            payload: {
              id: `roulette_${Date.now()}`,
              game: 'roulette',
              bet: totalBet,
              win: totalWin,
              multiplier: totalWin / totalBet,
              timestamp: Date.now(),
            },
          });
        }, 500);
      }
    };

    animRef.current = requestAnimationFrame(animate);
  }, [spinning, state.currency.izp, totalBet, dispatch, selectedBets, bet, wheelRotation, ballRotation]);

  useEffect(() => {
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, []);

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-red flex items-center gap-2">
            <img src="/images/icon_roulette.png" className="w-6 h-6 object-contain" alt="" /> Рулетка
          </h1>
          <p className="text-[10px] text-slate-500">Европейская рулетка 0-36</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Last results */}
      <div className="px-4 pb-2">
        <div className="flex items-center gap-1.5">
          <RotateCcw size={12} className="text-slate-500" />
          <span className="text-xs text-slate-500">История:</span>
          <div className="flex gap-1">
            {lastResults.map((n, i) => (
              <span key={i} className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold ${getNumberColor(n)}`}>
                {n}
              </span>
            ))}
            {lastResults.length === 0 && <span className="text-xs text-slate-600">-</span>}
          </div>
        </div>
      </div>

      {/* Wheel */}
      <div className="px-4 py-3">
        <div className="glass rounded-2xl p-4 relative flex items-center justify-center border border-red-500/20">
          <div className="relative w-64 h-64">
            {/* Wheel SVG */}
            <svg viewBox="0 0 200 200" className="w-full h-full" style={{ transform: `rotate(${wheelRotation}deg)`, transition: spinning ? 'none' : 'transform 0.3s' }}>
              {/* Outer rim */}
              <circle cx="100" cy="100" r="98" fill="none" stroke="#b45309" strokeWidth="4" />
              <circle cx="100" cy="100" r="94" fill="#1a1a2e" stroke="#78350f" strokeWidth="2" />
              {/* Sectors */}
              {NUMBERS.map((n, i) => {
                const startAngle = (i * 360 / 37 - 90) * Math.PI / 180;
                const endAngle = ((i + 1) * 360 / 37 - 90) * Math.PI / 180;
                const x1 = 100 + 85 * Math.cos(startAngle);
                const y1 = 100 + 85 * Math.sin(startAngle);
                const x2 = 100 + 85 * Math.cos(endAngle);
                const y2 = 100 + 85 * Math.sin(endAngle);
                const color = n === 0 ? '#16a34a' : isRed(n) ? '#dc2626' : '#1f2937';
                return (
                  <g key={n}>
                    <path d={`M 100 100 L ${x1} ${y1} A 85 85 0 0 1 ${x2} ${y2} Z`} fill={color} stroke="#1a1a2e" strokeWidth="0.5" />
                    {/* Number text */}
                    <text
                      x={100 + 72 * Math.cos((startAngle + endAngle) / 2)}
                      y={100 + 72 * Math.sin((startAngle + endAngle) / 2)}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="white"
                      fontSize="8"
                      fontWeight="bold"
                    >
                      {n}
                    </text>
                  </g>
                );
              })}
              {/* Center hub */}
              <circle cx="100" cy="100" r="15" fill="#78350f" stroke="#b45309" strokeWidth="2" />
              <circle cx="100" cy="100" r="8" fill="#451a03" />
            </svg>
            {/* Ball */}
            <div
              className="absolute w-3 h-3 bg-white rounded-full shadow-lg shadow-white/50"
              style={{
                top: '50%',
                left: '50%',
                marginLeft: '-6px',
                marginTop: '-6px',
                transform: `rotate(${ballRotation}deg) translateY(-110px)`,
                transition: spinning ? 'none' : 'transform 0.3s',
              }}
            />
            {/* Pointer */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-2">
              <div className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[12px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-lg" />
            </div>
          </div>

          {/* Win overlay */}
          {showWin && result !== null && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/50 backdrop-blur-sm rounded-2xl animate-slide-down">
              <div className="text-center">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center text-3xl font-bold mx-auto mb-2 ${getNumberColor(result)}`}>
                  {result}
                </div>
                <div className="text-2xl font-bold text-gradient-gold font-mono flex items-center justify-center gap-2">
                  +{winAmount}
                  <img src="/images/icon_izp.png" className="w-5 h-5 object-contain" alt="" />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bet amount */}
      <div className="px-4 pb-2">
        <div className="glass rounded-xl p-3 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400">Ставка на позицию</span>
            <div className="flex items-center gap-2 mt-1">
              <button onClick={() => setBet(Math.max(1, bet - 1))} className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center btn-press text-slate-400 font-bold">-</button>
              <span className="font-mono text-lg text-amber-400 font-bold min-w-[60px] text-center flex items-center justify-center gap-1">
                {bet} <img src="/images/icon_izp.png" className="w-3 h-3 object-contain" alt="" />
              </span>
              <button onClick={() => setBet(Math.min(100, bet + 1))} className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center btn-press text-slate-400 font-bold">+</button>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400">Ставок: {selectedBets.length}</span>
            <div className="font-mono text-sm text-violet-300 font-bold flex items-center justify-end gap-1">
              {totalBet} <img src="/images/icon_izp.png" className="w-3 h-3 object-contain" alt="" />
            </div>
          </div>
        </div>
      </div>

      {/* Bet grid */}
      <div className="px-4 pb-2">
        <div className="glass rounded-xl p-3">
          {/* Zero */}
          <div className="flex justify-center mb-2">
            <button
              onClick={() => placeBet('number', 0, 36)}
              className={`w-12 h-12 rounded-xl font-bold text-lg transition-all btn-press ${
                selectedBets.some(b => b.type === 'number' && b.value === 0)
                  ? 'bg-green-500 text-white shadow-lg shadow-green-500/30 scale-105'
                  : 'bg-green-600/30 text-green-400 border border-green-500/30'
              }`}
            >
              0
            </button>
          </div>

          {/* Numbers grid */}
          <div className="grid grid-cols-6 gap-1 mb-2">
            {Array.from({ length: 36 }, (_, i) => i + 1).map(n => (
              <button
                key={n}
                onClick={() => placeBet('number', n, 36)}
                className={`h-9 rounded-lg font-bold text-sm transition-all btn-press ${
                  selectedBets.some(b => b.type === 'number' && b.value === n)
                    ? 'bg-amber-400 text-slate-900 shadow-lg shadow-amber-400/30 scale-105'
                    : isRed(n) ? 'bg-red-600/40 text-red-300 border border-red-500/30' : 'bg-slate-800 text-slate-300 border border-white/10'
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Special bets */}
          <div className="grid grid-cols-3 gap-1">
            <button onClick={() => placeBet('color', 'red', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'color' && b.value === 'red') ? 'bg-red-500 text-white shadow-lg' : 'bg-red-600/20 text-red-400 border border-red-500/20'}`}>
              Красное x2
            </button>
            <button onClick={() => placeBet('color', 'black', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'color' && b.value === 'black') ? 'bg-gray-700 text-white shadow-lg' : 'bg-gray-700/30 text-gray-300 border border-gray-500/20'}`}>
              Черное x2
            </button>
            <button onClick={() => placeBet('evenodd', 'even', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'evenodd' && b.value === 'even') ? 'bg-blue-500 text-white shadow-lg' : 'bg-blue-600/20 text-blue-400 border border-blue-500/20'}`}>
              Четное x2
            </button>
            <button onClick={() => placeBet('evenodd', 'odd', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'evenodd' && b.value === 'odd') ? 'bg-blue-500 text-white shadow-lg' : 'bg-blue-600/20 text-blue-400 border border-blue-500/20'}`}>
              Нечетное x2
            </button>
            <button onClick={() => placeBet('range', '1-18', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'range' && b.value === '1-18') ? 'bg-violet-500 text-white shadow-lg' : 'bg-violet-600/20 text-violet-400 border border-violet-500/20'}`}>
              1-18 x2
            </button>
            <button onClick={() => placeBet('range', '19-36', 2)} className={`py-2 rounded-lg font-bold text-sm transition-all btn-press ${selectedBets.some(b => b.type === 'range' && b.value === '19-36') ? 'bg-violet-500 text-white shadow-lg' : 'bg-violet-600/20 text-violet-400 border border-violet-500/20'}`}>
              19-36 x2
            </button>
          </div>
        </div>
      </div>

      {/* Spin and Clear */}
      <div className="px-4 pb-2 flex gap-2">
        <button onClick={clearBets} disabled={spinning || selectedBets.length === 0}
          className="flex-1 py-3 rounded-xl font-bold text-slate-400 bg-slate-800 border border-white/10 btn-press disabled:opacity-50">
          Очистить
        </button>
        <button onClick={spin} disabled={spinning || selectedBets.length === 0}
          className={`flex-[2] py-3 rounded-xl font-bold text-lg transition-all btn-press ${
            spinning ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
            : 'gradient-red text-white shadow-lg shadow-red-500/20'
          }`}>
          {spinning ? (
            <span className="flex items-center justify-center gap-2">
              <span className="animate-spin">⚡</span> Крутим...
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <img src="/images/icon_roulette.png" className="w-5 h-5 object-contain" alt="" />
              КРУТИТЬ ЗА {totalBet}
              <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
            </span>
          )}
        </button>
      </div>

      <div className="px-4 pb-6 text-center">
        <p className="text-[10px] text-slate-600">Ставки: {selectedBets.map(b => `${b.type === 'number' ? `#${b.value}` : b.value}`).join(', ') || 'нет'}</p>
      </div>
    </div>
  );
}
