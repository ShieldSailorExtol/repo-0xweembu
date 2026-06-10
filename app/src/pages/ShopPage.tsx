import { useGame, SKIN_IMAGES } from '@/context/GameContext';
import { ArrowLeft, Check, Lock, Zap, Crown, Star } from 'lucide-react';
import { useState } from 'react';
import { notifyBot } from '@/lib/botBridge';

interface Props {
  onBack?: () => void;
}

interface SubPlan { id: string; name: string; months: number; price: number; perMonth: number; best?: boolean; }

const SUB_PLANS: SubPlan[] = [
  { id: 'sub_1m', name: '1 месяц', months: 1, price: 150, perMonth: 150 },
  { id: 'sub_3m', name: '3 месяца', months: 3, price: 367, perMonth: 122, best: true },
  { id: 'sub_12m', name: '12 месяцев', months: 12, price: 1000, perMonth: 83 },
];

const SUB_KEY = 'izlom_subscription';

function loadSub(): { plan: string; until: number } | null {
  try { return JSON.parse(localStorage.getItem(SUB_KEY) || 'null'); } catch { return null; }
}

export function ShopPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [confirmSkin, setConfirmSkin] = useState<string | null>(null);
  const [sub, setSub] = useState(loadSub);

  const buySub = (plan: SubPlan) => {
    if (state.currency.izp < plan.price) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }
    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: plan.price } });
    const base = sub && sub.until > Date.now() ? sub.until : Date.now();
    const until = base + plan.months * 30 * 24 * 60 * 60 * 1000;
    const next = { plan: plan.id, until };
    try { localStorage.setItem(SUB_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    setSub(next);
    dispatch({ type: 'SET_TOAST', payload: { message: `Подписка ${plan.name} активирована!`, type: 'success' } });
    notifyBot('subscription', { plan: plan.name, months: plan.months, price: plan.price });
  };

  const subActive = sub && sub.until > Date.now();
  const subUntil = subActive ? new Date(sub!.until).toLocaleDateString('ru-RU') : null;

  const handleBuy = (skinId: string) => {
    dispatch({ type: 'BUY_SKIN', payload: skinId });
    setConfirmSkin(null);
    dispatch({ type: 'SET_TOAST', payload: { message: 'Скин куплен!', type: 'success' } });
  };

  const handleEquip = (skinId: string) => {
    dispatch({ type: 'EQUIP_SKIN', payload: skinId });
    dispatch({ type: 'SET_TOAST', payload: { message: 'Скин экипирован!', type: 'success' } });
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-primary">Магазин скинов</h1>
          <p className="text-[10px] text-slate-500">Покупай и экипируй скины для кнопки</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_iz.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.iz.toLocaleString()}</span>
        </div>
      </div>

      {/* IZP subscriptions */}
      <div className="px-4 pb-3">
        <div className="flex items-center gap-2 mb-2">
          <Crown size={16} className="text-amber-400" />
          <h2 className="text-sm font-bold text-slate-200">Подписка IZ PREMIUM за IZP</h2>
        </div>
        {subActive && (
          <div className="glass rounded-xl p-3 mb-2 border border-amber-500/30 flex items-center gap-2">
            <Star size={16} className="text-amber-400" />
            <p className="text-xs text-amber-300">Подписка активна до {subUntil}</p>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          {SUB_PLANS.map((p) => (
            <button
              key={p.id}
              onClick={() => buySub(p)}
              className={`relative glass rounded-2xl p-3 text-center btn-press transition-all ${p.best ? 'border border-amber-500/50 bg-amber-500/5' : 'border border-white/5'}`}
            >
              {p.best && <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] bg-amber-400 text-slate-900 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">ХИТ</span>}
              <p className="text-xs font-bold text-slate-200">{p.name}</p>
              <div className="flex items-center justify-center gap-1 mt-1">
                <span className="text-lg font-extrabold text-gradient-gold">{p.price}</span>
                <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">~{p.perMonth} IZP/мес</p>
            </button>
          ))}
        </div>
        <p className="text-[10px] text-slate-600 mt-2 text-center">PREMIUM: бонусы к кликам, эксклюзивные кейсы и повышенные выплаты</p>
      </div>

      {/* Current skin preview */}
      <div className="px-4 pb-3">
        <div className="glass rounded-2xl p-4 text-center border border-violet-500/20">
          <p className="text-xs text-slate-400 mb-3">Предпросмотр кнопки</p>
          <div className="flex justify-center">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center"
              style={{
                background: state.skins.find(s => s.active)
                  ? `radial-gradient(circle at 35% 35%, ${state.skins.find(s => s.active)?.color}dd, ${state.skins.find(s => s.active)?.color}44)`
                  : 'radial-gradient(circle at 35% 35%, #6366f1dd, #6366f144)',
                boxShadow: state.skins.find(s => s.active)
                  ? `0 0 30px ${state.skins.find(s => s.active)?.color}44`
                  : '0 0 30px #6366f144',
              }}
            >
              <img src={SKIN_IMAGES[state.skins.find(s => s.active)?.id || 'default'] || '/images/clicker_coin.png'} className="w-16 h-16 object-contain" alt="" />
            </div>
          </div>
          <p className="text-sm text-violet-300 font-medium mt-2">
            {state.skins.find(s => s.active)?.name || 'Стандарт'}
          </p>
          <p className="text-xs text-slate-500">{state.skins.find(s => s.active)?.bonus || 'Базовый'}</p>
        </div>
      </div>

      {/* Skins list */}
      <div className="px-4 pb-6 space-y-3">
        {state.skins.map((skin) => (
          <div
            key={skin.id}
            className={`glass rounded-xl p-4 transition-all ${
              skin.active ? 'border border-violet-500/40 bg-violet-500/5' : 'border border-white/5'
            }`}
          >
            <div className="flex items-center gap-4">
              {/* Skin preview circle */}
              <div
                className="w-14 h-14 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: `radial-gradient(circle at 35% 35%, ${skin.color}dd, ${skin.color}44)`,
                  boxShadow: `0 0 15px ${skin.color}33`,
                }}
              >
                <img src={SKIN_IMAGES[skin.id] || '/images/clicker_coin.png'} className="w-10 h-10 object-contain" alt="" loading="lazy" />
              </div>

              {/* Skin info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-200">{skin.name}</h3>
                  {skin.active && (
                    <span className="text-[10px] bg-violet-500/20 text-violet-300 px-2 py-0.5 rounded-full font-medium">
                      Активен
                    </span>
                  )}
                </div>
                <p className="text-xs text-amber-400 mt-0.5">{skin.bonus}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {skin.price === 0 ? 'Бесплатно' : (
                    <span className="flex items-center gap-1">
                      {skin.price.toLocaleString()}
                      <img src="/images/icon_iz.png" className="w-3 h-3 object-contain" alt="" />
                    </span>
                  )}
                </p>
              </div>

              {/* Action button */}
              <div>
                {skin.owned ? (
                  skin.active ? (
                    <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
                      <Check size={18} className="text-violet-400" />
                    </div>
                  ) : (
                    <button
                      onClick={() => handleEquip(skin.id)}
                      className="px-3 py-2 rounded-xl gradient-primary text-white text-xs font-bold btn-press"
                    >
                      Надеть
                    </button>
                  )
                ) : (
                  <button
                    onClick={() => {
                      if (state.currency.iz >= skin.price) {
                        setConfirmSkin(skin.id);
                      } else {
                        dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZ!', type: 'error' } });
                      }
                    }}
                    disabled={state.currency.iz < skin.price}
                    className={`px-3 py-2 rounded-xl text-xs font-bold btn-press flex items-center gap-1 ${
                      state.currency.iz >= skin.price
                        ? 'gradient-gold text-slate-900'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Lock size={12} />
                    {skin.price.toLocaleString()}
                    <img src="/images/icon_iz.png" className="w-3 h-3 object-contain" alt="" />
                  </button>
                )}
              </div>
            </div>

            {/* Confirm buy dialog */}
            {confirmSkin === skin.id && (
              <div className="mt-3 p-3 rounded-lg bg-slate-800/50 border border-white/5 animate-slide-down">
                <p className="text-xs text-slate-400 mb-2">Купить скин &quot;{skin.name}&quot; за {skin.price.toLocaleString()} IZ?</p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmSkin(null)} className="flex-1 py-2 rounded-lg bg-slate-700 text-slate-300 text-xs font-bold btn-press">Отмена</button>
                  <button onClick={() => handleBuy(skin.id)} className="flex-1 py-2 rounded-lg gradient-gold text-slate-900 text-xs font-bold btn-press">Купить</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Tip */}
      <div className="px-4 pb-20">
        <div className="glass rounded-xl p-3 text-center">
          <Zap size={14} className="text-amber-400 mx-auto mb-1" />
          <p className="text-xs text-slate-500">Скины дают бонус к количеству IZ за клик. Чем дороже скин — тем больше бонус!</p>
          <p className="text-xs text-slate-600 mt-1">Королевский скин дает +100% к кликам</p>
        </div>
      </div>
    </div>
  );
}
