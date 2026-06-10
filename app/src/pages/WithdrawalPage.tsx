import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Users, Lock, Unlock, Send, Copy, CheckCircle } from 'lucide-react';

interface Props {
  onBack: () => void;
}

export function WithdrawalPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [activeTab, setActiveTab] = useState<'izp' | 'stars'>('izp');
  const [amount, setAmount] = useState('');
  const [wallet, setWallet] = useState('');
  const [copied, setCopied] = useState(false);
  const REFERRAL_REQUIRED = 5;
  const canWithdraw = state.referralCount >= REFERRAL_REQUIRED;
  const [processing, setProcessing] = useState(false);

  // Generate referral link
  const referralLink = typeof window !== 'undefined'
    ? `https://t.me/izlom_bot?start=ref_${Math.random().toString(36).substr(2, 9)}`
    : '';

  const handleCopyReferral = () => {
    navigator.clipboard.writeText(referralLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      dispatch({ type: 'SET_TOAST', payload: { message: 'Ссылка скопирована!', type: 'success' } });
    });
  };

  const handleWithdraw = async () => {
    if (!canWithdraw) {
      dispatch({ type: 'SET_TOAST', payload: { message: `Пригласите еще ${REFERRAL_REQUIRED - state.referralCount} друзей`, type: 'error' } });
      return;
    }

    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount < 1) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Минимальная сумма: 1', type: 'error' } });
      return;
    }

    if (!wallet.trim()) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Введите кошелек/адрес', type: 'error' } });
      return;
    }

    const currency = activeTab === 'izp' ? 'izp' : 'stars';
    if (state.currency[currency] < numAmount) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно средств!', type: 'error' } });
      return;
    }

    setProcessing(true);
    await new Promise(resolve => setTimeout(resolve, 2000));

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency, amount: numAmount } });
    dispatch({ type: 'SET_TOAST', payload: { message: 'Вывод успешно оформлен!', type: 'success' } });

    dispatch({
      type: 'ADD_HISTORY',
      payload: {
        id: `withdraw_${Date.now()}`,
        type: 'purchase',
        amount: numAmount,
        timestamp: Date.now(),
      },
    });

    setProcessing(false);
    setAmount('');
    setWallet('');
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-emerald">Вывод</h1>
          <p className="text-[10px] text-slate-500">Рефералы: {state.referralCount}/{REFERRAL_REQUIRED}</p>
        </div>
      </div>

      {/* Referral progress */}
      <div className="px-4 pb-3">
        <div className={`glass rounded-2xl p-4 ${canWithdraw ? 'border border-green-500/30' : 'border border-amber-500/30'}`}>
          <div className="flex items-center gap-3 mb-3">
            {canWithdraw ? (
              <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                <Unlock size={20} className="text-green-400" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                <Lock size={20} className="text-amber-400" />
              </div>
            )}
            <div>
              <h3 className="text-sm font-bold text-slate-200">
                {canWithdraw ? 'Вывод разблокирован!' : 'Вывод заблокирован'}
              </h3>
              <p className="text-xs text-slate-500">
                {canWithdraw
                  ? 'Вы можете выводить средства'
                  : `Пригласите ${REFERRAL_REQUIRED} друзей для разблокировки`
                }
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2.5 bg-slate-700 rounded-full overflow-hidden mb-3">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(100, (state.referralCount / REFERRAL_REQUIRED) * 100)}%`,
                background: canWithdraw
                  ? 'linear-gradient(90deg, #22c55e, #4ade80)'
                  : 'linear-gradient(90deg, #f59e0b, #fbbf24)',
              }}
            />
          </div>

          {/* Referral link */}
          <div className="flex items-center gap-2">
            <div className="flex-1 glass rounded-lg px-3 py-2 text-xs text-slate-400 truncate">
              {referralLink}
            </div>
            <button
              onClick={handleCopyReferral}
              className="px-3 py-2 rounded-lg gradient-primary text-white text-xs font-bold btn-press flex items-center gap-1"
            >
              {copied ? <CheckCircle size={14} /> : <Copy size={14} />}
              {copied ? 'OK' : 'Копировать'}
            </button>
          </div>

          <p className="text-xs text-slate-600 mt-2 flex items-center gap-1">
            <Users size={12} />
            Приглашено: {state.referralCount} | Бонус: {state.referralBonus} IZP
          </p>
        </div>
      </div>

      {/* Withdrawal form */}
      {canWithdraw && (
        <div className="px-4 pb-3 animate-slide-down">
          {/* Currency tabs */}
          <div className="flex gap-2 mb-3">
            <button
              onClick={() => setActiveTab('izp')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold btn-press flex items-center justify-center gap-1 ${
                activeTab === 'izp' ? 'gradient-primary text-white' : 'glass text-slate-400'
              }`}
            >
              <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
              IZP
            </button>
            <button
              onClick={() => setActiveTab('stars')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold btn-press flex items-center justify-center gap-1 ${
                activeTab === 'stars' ? 'gradient-primary text-white' : 'glass text-slate-400'
              }`}
            >
              <img src="/images/icon_stars.png" className="w-4 h-4 object-contain" alt="" />
              Stars
            </button>
          </div>

          {/* Balance */}
          <div className="glass rounded-xl p-3 mb-3 flex items-center justify-between">
            <span className="text-xs text-slate-400">Баланс</span>
            <span className="font-mono text-sm text-amber-400 font-bold flex items-center gap-1">
              {activeTab === 'izp' ? state.currency.izp : state.currency.stars.toFixed(2)}
              <img src={activeTab === 'izp' ? '/images/icon_izp.png' : '/images/icon_stars.png'} className="w-4 h-4 object-contain" alt="" />
            </span>
          </div>

          {/* Amount */}
          <div className="glass rounded-xl p-3 mb-3">
            <label className="text-xs text-slate-400 block mb-2">Сумма</label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Введите сумму"
              className="w-full bg-slate-800 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50 font-mono"
            />
          </div>

          {/* Wallet */}
          <div className="glass rounded-xl p-3 mb-3">
            <label className="text-xs text-slate-400 block mb-2">
              {activeTab === 'izp' ? 'Адрес кошелька' : 'Telegram @username'}
            </label>
            <input
              type="text"
              value={wallet}
              onChange={(e) => setWallet(e.target.value)}
              placeholder={activeTab === 'izp' ? 'Введите адрес кошелька' : '@username'}
              className="w-full bg-slate-800 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder-slate-500 outline-none border border-white/5 focus:border-violet-500/50"
            />
          </div>

          {/* Submit */}
          <button
            onClick={handleWithdraw}
            disabled={processing || !amount || !wallet}
            className={`w-full py-4 rounded-2xl font-bold text-lg btn-press flex items-center justify-center gap-2 ${
              processing ? 'bg-slate-700 text-slate-500'
              : !amount || !wallet ? 'bg-slate-800 text-slate-500'
              : 'gradient-emerald text-white shadow-lg shadow-emerald-500/20'
            }`}
          >
            {processing ? (
              <span className="animate-spin">⚡</span>
            ) : (
              <Send size={18} />
            )}
            {processing ? 'Обработка...' : 'Вывести'}
          </button>
        </div>
      )}

      {!canWithdraw && (
        <div className="px-4 pb-20">
          <div className="glass rounded-xl p-6 text-center">
            <Lock size={40} className="text-slate-600 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-400 mb-2">Вывод заблокирован</h3>
            <p className="text-sm text-slate-600">Пригласите {REFERRAL_REQUIRED} друзей по реферальной ссылке выше, чтобы разблокировать вывод средств.</p>
          </div>
        </div>
      )}

      {canWithdraw && <div className="pb-20" />}
    </div>
  );
}
