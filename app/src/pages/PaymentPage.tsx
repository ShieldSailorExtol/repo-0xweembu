import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Sparkles, Tag, Gift } from 'lucide-react';

interface Props {
  onBack: () => void;
}

const PACKAGES = [
  { id: 'starter', coins: 20, price: 10, label: 'Стартовый', popular: false, bonus: 0 },
  { id: 'basic', coins: 50, price: 22, label: 'Базовый', popular: false, bonus: 10 },
  { id: 'standard', coins: 100, price: 40, label: 'Стандарт', popular: true, bonus: 25 },
  { id: 'premium', coins: 250, price: 90, label: 'Премиум', popular: false, bonus: 75 },
  { id: 'vip', coins: 500, price: 160, label: 'VIP', popular: false, bonus: 200 },
  { id: 'legend', coins: 1000, price: 275, label: 'Легенда', popular: false, bonus: 500 },
];

const PROMO_CODES: Record<string, number> = {
  'WELCOME': 20,
  'BONUS10': 10,
  'BONUS25': 25,
  'BONUS50': 50,
  'START': 15,
};

export function PaymentPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoBonus, setPromoBonus] = useState(0);
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [showPromoInput, setShowPromoInput] = useState(false);

  const handleApplyPromo = () => {
    const code = promoCode.trim().toUpperCase();
    const bonus = PROMO_CODES[code];
    if (bonus) {
      setPromoApplied(true);
      setPromoBonus(bonus);
      dispatch({ type: 'SET_TOAST', payload: { message: `Промокод активирован! +${bonus}% бонус`, type: 'success' } });
    } else {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Неверный промокод', type: 'error' } });
    }
  };

  const handlePayment = async (pkg: typeof PACKAGES[0]) => {
    if (processing) return;
    setProcessing(true);
    setSelectedPackage(pkg.id);

    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Calculate coins with bonuses
    let totalCoins = pkg.coins + pkg.bonus;
    if (promoApplied) {
      totalCoins = Math.round(totalCoins * (1 + promoBonus / 100));
    }

    dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: totalCoins } });
    dispatch({ type: 'SET_TOAST', payload: { message: `+${totalCoins} IZP зачислено!`, type: 'success' } });

    // Add to history
    dispatch({
      type: 'ADD_HISTORY',
      payload: {
        id: `pay_${Date.now()}`,
        type: 'purchase',
        amount: totalCoins,
        timestamp: Date.now(),
      },
    });

    setProcessing(false);
    setSelectedPackage(null);
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-gold">Пополнение</h1>
          <p className="text-[10px] text-green-400">от 0.18 ₽ за IZP — дешевле, чем в боте</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Promo Code */}
      <div className="px-4 pb-3">
        <button
          onClick={() => setShowPromoInput(!showPromoInput)}
          className="flex items-center gap-2 text-xs text-amber-400 btn-press mb-2"
        >
          <Tag size={14} />
          {promoApplied ? 'Промокод применен' : 'Есть промокод?'}
          {promoApplied && <Sparkles size={14} className="text-green-400" />}
        </button>

        {showPromoInput && (
          <div className="glass rounded-xl p-3 animate-slide-down">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="Введите промокод"
                disabled={promoApplied}
                className="flex-1 bg-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50"
              />
              <button
                onClick={handleApplyPromo}
                disabled={promoApplied || !promoCode.trim()}
                className={`px-4 py-2 rounded-lg text-sm font-bold btn-press ${
                  promoApplied
                    ? 'bg-green-500/20 text-green-400'
                    : 'gradient-primary text-white'
                }`}
              >
                {promoApplied ? 'OK' : 'Применить'}
              </button>
            </div>
            {promoApplied && (
              <p className="text-xs text-green-400 mt-2">+{promoBonus}% к пополнению</p>
            )}
          </div>
        )}
      </div>

      {/* Packages */}
      <div className="px-4 pb-3">
        <h2 className="text-sm text-slate-400 mb-2">Выберите пакет</h2>
        <div className="space-y-2">
          {PACKAGES.map((pkg) => {
            let totalCoins = pkg.coins + pkg.bonus;
            if (promoApplied) {
              totalCoins = Math.round(totalCoins * (1 + promoBonus / 100));
            }
            const isSelected = selectedPackage === pkg.id;

            return (
              <button
                key={pkg.id}
                onClick={() => handlePayment(pkg)}
                disabled={processing}
                className={`w-full glass rounded-xl p-4 text-left transition-all btn-press relative overflow-hidden ${
                  pkg.popular ? 'border border-amber-500/40' : 'border border-white/5'
                } ${isSelected ? 'bg-violet-500/10 border-violet-500/40' : ''}`}
              >
                {pkg.popular && (
                  <div className="absolute top-0 right-0 bg-gradient-to-l from-amber-500 to-amber-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg">
                    Популярный
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-600/30 to-purple-600/30 flex items-center justify-center">
                      <img src="/images/icon_izp.png" className="w-8 h-8 object-contain" alt="" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-200">{pkg.label}</h3>
                        {pkg.bonus > 0 && (
                          <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full">
                            +{pkg.bonus}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className="text-lg font-bold text-amber-400 font-mono">{pkg.coins}</span>
                        <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
                        {promoApplied && (
                          <span className="text-xs text-green-400 ml-1">{'->'} {totalCoins}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    {isSelected && processing ? (
                      <div className="w-8 h-8 border-2 border-violet-400 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <div className="flex items-center gap-1">
                        <span className="text-sm font-bold text-slate-200">{pkg.price} RUB</span>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Info */}
      <div className="px-4 pb-20">
        <div className="glass rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <Gift size={14} className="text-violet-400" />
            <span className="text-xs text-violet-300 font-medium">Как это работает</span>
          </div>
          <p className="text-xs text-slate-500">1. Выберите пакет IZP</p>
          <p className="text-xs text-slate-500">2. Оплата через ЮKassa</p>
          <p className="text-xs text-slate-500">3. IZP зачисляются мгновенно</p>
          <p className="text-xs text-slate-500 mt-2">Чем больше пакет — тем выгоднее!</p>
        </div>
      </div>
    </div>
  );
}
