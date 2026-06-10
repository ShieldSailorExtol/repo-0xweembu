import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, ArrowRightLeft, TrendingDown, TrendingUp } from 'lucide-react';

interface Props {
  onBack: () => void;
}

// Exchange rates
const RATES = {
  stars_to_izp: 0.5,   // 1 Star = 0.5 IZP
  iz_to_izp: 0.001,    // 1000 IZ = 1 IZP
  izp_to_iz: 1000,     // 1 IZP = 1000 IZ
};

const EXCHANGE_PAIRS = [
  { id: 'stars_to_izp', from: 'stars', to: 'izp', rate: RATES.stars_to_izp, label: 'Stars → IZP', desc: 'Обменять звезды на IZP' },
  { id: 'iz_to_izp', from: 'iz', to: 'izp', rate: RATES.iz_to_izp, label: 'IZ → IZP', desc: 'Обменять IZ на IZP' },
  { id: 'izp_to_iz', from: 'izp', to: 'iz', rate: RATES.izp_to_iz, label: 'IZP → IZ', desc: 'Обменять IZP на IZ' },
];

export function ExchangePage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [selectedPair, setSelectedPair] = useState('stars_to_izp');
  const [amount, setAmount] = useState('');
  const [processing, setProcessing] = useState(false);

  const pair = EXCHANGE_PAIRS.find(p => p.id === selectedPair)!;
  const fromCurrency = pair.from as 'stars' | 'iz' | 'izp';
  const toCurrency = pair.to as 'stars' | 'iz' | 'izp';

  const calculateOutput = (input: string) => {
    const num = parseFloat(input);
    if (!num || num <= 0) return 0;
    if (pair.id === 'izp_to_iz') return Math.floor(num * pair.rate);
    return Math.floor(num * pair.rate * 100) / 100;
  };

  const handleExchange = async () => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Введите сумму', type: 'error' } });
      return;
    }

    if (state.currency[fromCurrency] < numAmount) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно средств!', type: 'error' } });
      return;
    }

    setProcessing(true);
    await new Promise(resolve => setTimeout(resolve, 1500));

    const output = calculateOutput(amount);

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: fromCurrency, amount: numAmount } });
    dispatch({ type: 'ADD_CURRENCY', payload: { currency: toCurrency, amount: output } });

    dispatch({
      type: 'ADD_HISTORY',
      payload: {
        id: `exchange_${Date.now()}`,
        type: 'exchange',
        amount: numAmount,
        timestamp: Date.now(),
      },
    });

    dispatch({ type: 'SET_TOAST', payload: { message: `Обмен успешен! +${output} ${toCurrency.toUpperCase()}`, type: 'success' } });
    setProcessing(false);
    setAmount('');
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-emerald flex items-center gap-2">
            <ArrowRightLeft size={20} /> Обменник
          </h1>
          <p className="text-[10px] text-slate-500">Обмен валют по курсу</p>
        </div>
      </div>

      {/* Currency pairs */}
      <div className="px-4 pb-3">
        <div className="space-y-2">
          {EXCHANGE_PAIRS.map((p) => (
            <button
              key={p.id}
              onClick={() => { setSelectedPair(p.id); setAmount(''); }}
              className={`w-full glass rounded-xl p-3 text-left btn-press transition-all ${
                selectedPair === p.id ? 'border border-emerald-500/40 bg-emerald-500/5' : 'border border-white/5'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  <img
                    src={p.from === 'stars' ? '/images/icon_stars.png' : p.from === 'iz' ? '/images/icon_iz.png' : '/images/icon_izp.png'}
                    className="w-8 h-8 object-contain rounded-full border-2 border-slate-800 bg-slate-900"
                    alt=""
                  />
                  <img
                    src={p.to === 'stars' ? '/images/icon_stars.png' : p.to === 'iz' ? '/images/icon_iz.png' : '/images/icon_izp.png'}
                    className="w-8 h-8 object-contain rounded-full border-2 border-slate-800 bg-slate-900"
                    alt=""
                  />
                </div>
                <div className="flex-1">
                  <h3 className="text-sm font-bold text-slate-200">{p.label}</h3>
                  <p className="text-xs text-slate-500">{p.desc}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-emerald-400 font-mono">
                    1 {p.from.toUpperCase()} = {p.rate >= 1 ? p.rate.toLocaleString() : p.rate} {p.to.toUpperCase()}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Exchange form */}
      <div className="px-4 pb-3">
        <div className="glass rounded-2xl p-4">
          {/* From */}
          <div className="mb-4">
            <label className="text-xs text-slate-400 block mb-2 flex items-center gap-1">
              <TrendingDown size={12} /> Отдаете
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="flex-1 bg-slate-800 rounded-xl px-4 py-3 text-lg text-slate-200 placeholder-slate-600 outline-none border border-white/5 focus:border-violet-500/50 font-mono"
              />
              <div className="flex items-center gap-1.5 glass rounded-xl px-3 py-3">
                <img
                  src={fromCurrency === 'stars' ? '/images/icon_stars.png' : fromCurrency === 'iz' ? '/images/icon_iz.png' : '/images/icon_izp.png'}
                  className="w-5 h-5 object-contain"
                  alt=""
                />
                <span className="text-sm font-bold text-slate-300">{fromCurrency.toUpperCase()}</span>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Баланс: {fromCurrency === 'stars' ? state.currency.stars.toFixed(2) : state.currency[fromCurrency].toLocaleString()}
            </p>
          </div>

          {/* Arrow */}
          <div className="flex justify-center mb-4">
            <div className="w-10 h-10 rounded-full glass flex items-center justify-center">
              <ArrowRightLeft size={18} className="text-emerald-400" />
            </div>
          </div>

          {/* To */}
          <div className="mb-4">
            <label className="text-xs text-slate-400 block mb-2 flex items-center gap-1">
              <TrendingUp size={12} /> Получаете
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-slate-800/50 rounded-xl px-4 py-3 text-lg text-emerald-400 font-mono border border-white/5">
                {calculateOutput(amount) || 0}
              </div>
              <div className="flex items-center gap-1.5 glass rounded-xl px-3 py-3">
                <img
                  src={toCurrency === 'stars' ? '/images/icon_stars.png' : toCurrency === 'iz' ? '/images/icon_iz.png' : '/images/icon_izp.png'}
                  className="w-5 h-5 object-contain"
                  alt=""
                />
                <span className="text-sm font-bold text-slate-300">{toCurrency.toUpperCase()}</span>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Баланс: {toCurrency === 'stars' ? state.currency.stars.toFixed(2) : state.currency[toCurrency].toLocaleString()}
            </p>
          </div>

          {/* Rate */}
          <div className="text-center mb-4 py-2 rounded-lg bg-slate-800/30">
            <p className="text-xs text-slate-500">
              Курс: 1 {fromCurrency.toUpperCase()} = {pair.rate >= 1 ? pair.rate.toLocaleString() : pair.rate} {toCurrency.toUpperCase()}
            </p>
          </div>

          {/* Exchange button */}
          <button
            onClick={handleExchange}
            disabled={processing || !amount}
            className={`w-full py-4 rounded-2xl font-bold text-lg btn-press flex items-center justify-center gap-2 ${
              processing ? 'bg-slate-700 text-slate-500'
              : !amount ? 'bg-slate-800 text-slate-500'
              : 'gradient-emerald text-white shadow-lg shadow-emerald-500/20'
            }`}
          >
            {processing ? <span className="animate-spin">⚡</span> : <ArrowRightLeft size={18} />}
            {processing ? 'Обмен...' : 'Обменять'}
          </button>
        </div>
      </div>

      <div className="pb-20" />
    </div>
  );
}
