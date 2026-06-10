import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGame } from '@/context/GameContext';
import { CaseItemArt, RARITY_META, type ArtKey } from '@/components/CaseArt';
import { Clock, Gift as GiftIcon, Sparkles, X, Package, Star as StarLucide } from 'lucide-react';
import { notifyBot } from '@/lib/botBridge';

type Rarity = keyof typeof RARITY_META;

interface LootItem {
  id: string;
  name: string;
  art: ArtKey;
  rarity: Rarity;
  value: number; // payout in IZP
  weight: number; // relative drop chance
  img?: string; // real PNG art
  withdrawable?: boolean; // NFT gift / premium / stars — can request withdrawal
}

interface CaseDef {
  id: string;
  name: string;
  tagline: string;
  price: number; // IZP, 0 = free
  accent: string;
  ring: string;
  free?: boolean;
  thumb?: string; // case PNG thumbnail
  items: LootItem[];
}

const L = (id: string, name: string, art: ArtKey, rarity: Rarity, value: number, weight: number): LootItem =>
  ({ id, name, art, rarity, value, weight });

const G = (id: string, name: string, img: string, rarity: Rarity, value: number, weight: number, withdrawable = true): LootItem =>
  ({ id, name, art: 'gift', rarity, value, weight, img: `/images/${img}.png`, withdrawable });

const IzpIcon = ({ s = 12 }: { s?: number }) => (
  <img src="/images/icon_izp.png" alt="IZP" style={{ width: s, height: s }} className="inline object-contain align-[-2px]" draggable={false} />
);
const StarsIcon = ({ s = 11 }: { s?: number }) => (
  <img src="/images/icon_stars.png" alt="Stars" style={{ width: s, height: s }} className="inline object-contain align-[-2px]" draggable={false} />
);
function ItemName({ text }: { text: string }) {
  if (!text.includes('⭐')) return <>{text}</>;
  const [a, b] = text.split('⭐');
  return <>{a}<StarsIcon />{b}</>;
}

function ItemArt({ item, size }: { item: { art: ArtKey; img?: string }; size: number }) {
  if (item.img) {
    return <img src={item.img} alt="" width={size} height={size} loading="lazy" className="object-contain select-none" style={{ width: size, height: size }} draggable={false} />;
  }
  return <CaseItemArt art={item.art} size={size} />;
}

const FREE_ITEMS: LootItem[] = [
  L('f1', '5 звёзд', 'star', 'common', 5, 50),
  L('f2', '15 звёзд', 'star', 'common', 15, 28),
  G('f3', 'Сердечко', 'case_gift_love', 'uncommon', 40, 14, false),
  G('f4', 'Роза', 'case_gift_rosa', 'rare', 120, 6, false),
  G('f5', 'Мишка', 'case_gift_michka', 'epic', 350, 1.6),
  G('f6', '100 Telegram Stars', 'case_gift_stars', 'legendary', 1000, 0.4),
];

const BRONZE_ITEMS: LootItem[] = [
  L('b1', '30 звёзд', 'star', 'common', 30, 44),
  G('b2', 'Роза', 'case_gift_rosa', 'common', 60, 26, false),
  G('b3', 'Сердечко', 'case_gift_love', 'uncommon', 120, 16, false),
  L('b4', 'Торт', 'cake', 'uncommon', 180, 9),
  G('b5', 'Мишка', 'case_gift_michka', 'rare', 380, 3.5),
  G('b6', 'Подарок 400⭐', 'case_gift_1_1', 'epic', 900, 1.0),
  G('b7', 'Подарок 600⭐', 'case_gift_1_8', 'legendary', 2500, 0.25),
];

const GIFT_ITEMS: LootItem[] = [
  G('g1', 'Подарок 400⭐', 'case_gift_1_2', 'common', 400, 24),
  G('g2', 'Подарок 450⭐', 'case_gift_1_3', 'common', 450, 18),
  G('g3', 'Подарок 500⭐', 'case_gift_1_4', 'uncommon', 500, 14),
  G('g4', 'Подарок 550⭐', 'case_gift_1_5', 'uncommon', 550, 12),
  G('g5', 'Подарок 600⭐', 'case_gift_1_6', 'rare', 600, 10),
  G('g6', 'Подарок 700⭐', 'case_gift_2_1', 'rare', 700, 8),
  G('g7', 'Подарок 800⭐', 'case_gift_2_3', 'epic', 800, 6),
  G('g8', 'Подарок 1000⭐', 'case_gift_2_9', 'epic', 1000, 4),
  G('g9', 'Подарок 1200⭐', 'case_gift_3_2', 'legendary', 1200, 2.5),
  G('g10', 'Подарок 1500⭐', 'case_gift_3_5', 'mythic', 1500, 1.5),
];

const PREMIUM_ITEMS: LootItem[] = [
  G('p1', '50 Telegram Stars', 'case_gift_stars', 'common', 100, 40),
  G('p2', '150 Telegram Stars', 'case_gift_stars', 'uncommon', 300, 26),
  G('p3', '350 Telegram Stars', 'case_gift_stars', 'rare', 700, 18),
  G('p35', 'VPN подписка 1 мес', 'case_gift_premium', 'rare', 150, 12, true),
  G('p4', 'TG Premium 3 мес', 'case_gift_premium', 'epic', 1500, 10),
  G('p5', 'TG Premium 9 мес', 'case_gift_premium', 'legendary', 3500, 4.5),
  G('p6', 'TG Premium 12 мес', 'case_gift_premium', 'mythic', 5000, 1.5),
];

const MEGA_ITEMS: LootItem[] = [
  G('m1', '500 звёзд', 'case_gift_stars', 'common', 500, 34),
  G('m2', 'Подарок 1000⭐', 'case_gift_2_5', 'uncommon', 1000, 24),
  G('m3', 'Подарок 1100⭐', 'case_gift_3_1', 'rare', 2500, 16),
  G('m4', 'Подарок 1300⭐', 'case_gift_3_3', 'epic', 5000, 8),
  G('m45', 'NFT подарок', 'case_gift_2_7', 'legendary', 8000, 3),
  G('m5', 'Подарок 1500⭐', 'case_gift_3_4', 'legendary', 12000, 2.2),
  G('m6', 'TG Premium 12 мес + NFT', 'case_gift_premium', 'mythic', 40000, 0.3),
];

const TROLL_ITEMS: LootItem[] = [
  L('t1', 'Какаха', 'poop', 'common', 5, 50),
  L('t2', 'Клоун', 'clown', 'common', 25, 28),
  L('t3', 'Череп', 'skull', 'uncommon', 80, 13),
  L('t4', 'Монета IZ', 'coin', 'rare', 220, 6),
  L('t5', 'Бомба', 'bomb', 'epic', 600, 2.4),
  L('t6', 'Гигачад', 'chad', 'legendary', 2000, 0.6),
];

const MEME_ITEMS: LootItem[] = [
  L('me1', 'Дож', 'doge', 'common', 60, 40),
  L('me2', 'Пепе', 'pepe', 'common', 100, 26),
  L('me3', 'Клоун', 'clown', 'uncommon', 220, 16),
  L('me4', 'Кот', 'cat', 'rare', 500, 9),
  L('me5', 'Гигачад', 'chad', 'epic', 1500, 4),
  L('me6', 'Огонь', 'fire', 'legendary', 4500, 1.2),
  L('me7', 'Дож-легенда', 'doge', 'mythic', 12000, 0.2),
];

const CRYPTO_ITEMS: LootItem[] = [
  L('c1', '100 монет', 'coin', 'common', 100, 38),
  L('c2', 'Мешок денег', 'moneybag', 'uncommon', 400, 24),
  L('c3', 'Алмаз', 'diamond', 'rare', 1200, 15),
  L('c4', 'Ракета "на луну"', 'rocket', 'epic', 3000, 7),
  L('c5', 'Огонь профита', 'fire', 'legendary', 8000, 1.6),
  L('c6', 'Биткоин-кит', 'moneybag', 'mythic', 30000, 0.25),
];

const SPACE_ITEMS: LootItem[] = [
  L('s1', 'Звезда', 'star', 'common', 80, 40),
  L('s2', 'Пришелец', 'alien', 'uncommon', 300, 24),
  L('s3', 'Ракета', 'rocket', 'rare', 800, 15),
  L('s4', 'Алмаз галактики', 'diamond', 'epic', 2200, 7),
  L('s5', 'Корона космоса', 'crown', 'legendary', 7000, 1.4),
  L('s6', 'НЛО-джекпот', 'alien', 'mythic', 25000, 0.22),
];

const LUCKY_ITEMS: LootItem[] = [
  L('lk1', 'Монетка', 'coin', 'common', 70, 42),
  L('lk2', 'Кот удачи', 'cat', 'uncommon', 250, 24),
  L('lk3', 'Огонёк', 'fire', 'rare', 650, 15),
  L('lk4', 'Звезда', 'star', 'epic', 1800, 7),
  L('lk5', 'Кубок', 'trophy', 'legendary', 6500, 1.5),
  L('lk6', 'Корона удачи', 'crown', 'mythic', 22000, 0.25),
];

const CASES: CaseDef[] = [
  { id: 'free', name: 'Бесплатный кейс', tagline: 'Каждые 24 часа', price: 0, accent: 'from-emerald-500/40 to-teal-600/30', ring: '#22c55e', free: true, thumb: '/images/skin_case_free.png', items: FREE_ITEMS },
  { id: 'bronze', name: 'Бронзовый', tagline: 'Старт коллекции', price: 250, accent: 'from-amber-500/40 to-orange-600/30', ring: '#f59e0b', thumb: '/images/skin_case_bronse.png', items: BRONZE_ITEMS },
  { id: 'gifts', name: 'TG Подарки', tagline: 'Гифты 400–1500 Stars', price: 1000, accent: 'from-violet-500/40 to-fuchsia-600/30', ring: '#a855f7', thumb: '/images/skin_case_win.png', items: GIFT_ITEMS },
  { id: 'premium', name: 'TG Premium', tagline: 'Stars и Premium 3/9/12', price: 800, accent: 'from-sky-500/40 to-blue-600/30', ring: '#38bdf8', thumb: '/images/skin_case_tgpremium.png', items: PREMIUM_ITEMS },
  { id: 'troll', name: 'Тролль-кейс', tagline: 'Дёшево и смешно', price: 100, accent: 'from-lime-500/40 to-green-600/30', ring: '#84cc16', thumb: '/images/skin_case_trolli.png', items: TROLL_ITEMS },
  { id: 'meme', name: 'Мемный кейс', tagline: 'Doge • Pepe • Chad', price: 500, accent: 'from-green-500/40 to-emerald-600/30', ring: '#22c55e', thumb: '/images/skin_case_mems.png', items: MEME_ITEMS },
  { id: 'lucky', name: 'Кейс удачи', tagline: 'Поймай джекпот', price: 750, accent: 'from-yellow-500/40 to-amber-600/30', ring: '#eab308', thumb: '/images/skin_case_win.png', items: LUCKY_ITEMS },
  { id: 'space', name: 'Космо-кейс', tagline: 'НЛО до 25 000', price: 1500, accent: 'from-indigo-500/40 to-blue-600/30', ring: '#6366f1', thumb: '/images/skin_case_space.png', items: SPACE_ITEMS },
  { id: 'crypto', name: 'Крипто-кейс', tagline: 'To the moon', price: 2000, accent: 'from-orange-500/40 to-amber-600/30', ring: '#f97316', thumb: '/images/skin_case_crypto.png', items: CRYPTO_ITEMS },
  { id: 'mega', name: 'Мега кейс', tagline: 'Джекпот до 40 000', price: 5000, accent: 'from-rose-500/40 to-red-600/30', ring: '#ef4444', thumb: '/images/skin_case_mega.png', items: MEGA_ITEMS },
];

const FREE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const FREE_KEY = 'izlom_free_case_at';
const INV_KEY = 'izlom_case_inventory';

interface InvItem { name: string; art: ArtKey; rarity: Rarity; value: number; at: number; img?: string; withdrawable?: boolean; }

function weightedPick(items: LootItem[]): LootItem {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= it.weight;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

const STRIDE = 104; // item width (96) + gap (8)

export function CasesPage({ onBack }: { onBack?: () => void }) {
  const { state, dispatch } = useGame();
  const [active, setActive] = useState<CaseDef | null>(null);
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'result'>('idle');
  const [reel, setReel] = useState<LootItem[]>([]);
  const [offset, setOffset] = useState(0);
  const [won, setWon] = useState<LootItem | null>(null);
  const [freeAt, setFreeAt] = useState<number>(() => Number(localStorage.getItem(FREE_KEY) || 0));
  const [now, setNow] = useState(Date.now());
  const [inventory, setInventory] = useState<InvItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(INV_KEY) || '[]'); } catch { return []; }
  });
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const freeReady = now - freeAt >= FREE_COOLDOWN_MS;
  const freeLeft = Math.max(0, FREE_COOLDOWN_MS - (now - freeAt));
  const fmt = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const open = (c: CaseDef) => {
    if (phase === 'spinning') return;
    if (c.free) {
      if (!freeReady) {
        dispatch({ type: 'SET_TOAST', payload: { message: `Бесплатный кейс через ${fmt(freeLeft)}`, type: 'info' } });
        return;
      }
    } else if (state.currency.izp < c.price) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    const winning = weightedPick(c.items);
    const WIN_INDEX = 48;
    const arr: LootItem[] = [];
    for (let i = 0; i < 60; i++) {
      arr.push(i === WIN_INDEX ? winning : weightedPick(c.items));
    }
    setReel(arr);
    setWon(winning);
    setActive(c);
    setOffset(0);
    setPhase('spinning');

    // pay / set cooldown
    if (c.free) {
      const t = Date.now();
      setFreeAt(t);
      localStorage.setItem(FREE_KEY, String(t));
    } else {
      dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: c.price } });
    }

    // start the reel after layout
    requestAnimationFrame(() => {
      const vw = viewportRef.current?.clientWidth ?? 360;
      const jitter = (Math.random() - 0.5) * (STRIDE * 0.55);
      const target = vw / 2 - (WIN_INDEX * STRIDE + STRIDE / 2) + jitter;
      setOffset(target);
    });

    window.setTimeout(() => {
      setPhase('result');
      dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: winning.value } });
      dispatch({ type: 'SET_TOAST', payload: { message: `${winning.name} · +${winning.value} IZP`, type: 'success' } });
      notifyBot('case_win', { case: c.name, item: winning.name, rarity: winning.rarity, value: winning.value });
      setInventory(prev => {
        const next: InvItem[] = [{ name: winning.name, art: winning.art, rarity: winning.rarity, value: winning.value, at: Date.now(), img: winning.img, withdrawable: winning.withdrawable }, ...prev].slice(0, 50);
        localStorage.setItem(INV_KEY, JSON.stringify(next));
        notifyBot('inventory_sync', { count: next.length, top: next[0]?.name });
        return next;
      });
    }, 5200);
  };

  const close = () => {
    if (phase === 'spinning') return;
    setActive(null);
    setPhase('idle');
    setWon(null);
  };

  const bestInv = useMemo(() => [...inventory].sort((a, b) => b.value - a.value).slice(0, 8), [inventory]);

  return (
    <div className="flex flex-col min-h-full pb-24">
      {/* Header */}
      <div className="px-4 pt-4 pb-2">
        <div className="flex items-center gap-3">
          {onBack && (
            <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press shrink-0">
              <X size={18} className="text-slate-300 rotate-45" />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-black text-slate-100 flex items-center gap-2">
              <Package className="text-violet-400" size={24} /> Кейсы
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">Звёзды и подарки Telegram · открывай и выигрывай</p>
          </div>
        </div>
      </div>

      {/* Free case spotlight */}
      <div className="px-4 pb-3">
        <button
          onClick={() => open(CASES[0])}
          className="relative w-full overflow-hidden rounded-2xl p-4 text-left border border-emerald-400/40 bg-gradient-to-br from-emerald-500/25 to-teal-700/20 card-shine btn-press"
        >
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-2xl blur-xl" style={{ background: 'rgba(34,197,94,0.45)' }} />
              <div className="relative w-20 h-20 rounded-2xl bg-emerald-900/40 border border-emerald-400/40 flex items-center justify-center overflow-hidden">
                <img src="/images/skin_case_free.png" alt="" className="w-full h-full object-contain select-none" draggable={false} />
              </div>
            </div>
            <div className="flex-1">
              <div className="text-emerald-300 text-[11px] font-bold uppercase tracking-wide">Бесплатно каждые 24ч</div>
              <div className="text-lg font-extrabold text-white">Бесплатный кейс</div>
              {freeReady ? (
                <span className="inline-flex items-center gap-1 mt-1.5 bg-emerald-400 text-emerald-950 text-xs font-bold px-3 py-1 rounded-lg">
                  <Sparkles size={13} /> Открыть сейчас
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 mt-1.5 bg-black/30 text-emerald-200 text-xs font-mono px-3 py-1 rounded-lg">
                  <Clock size={13} /> {fmt(freeLeft)}
                </span>
              )}
            </div>
          </div>
        </button>
      </div>

      {/* Paid cases grid */}
      <div className="px-4 grid grid-cols-2 gap-3">
        {CASES.slice(1).map(c => {
          const best = [...c.items].sort((a, b) => b.value - a.value)[0];
          return (
            <button key={c.id} onClick={() => open(c)}
              className={`relative overflow-hidden rounded-2xl p-3 border border-white/10 bg-gradient-to-br ${c.accent} card-shine btn-press flex flex-col items-center text-center`}>
              <div className="relative my-1.5">
                <div className="absolute inset-0 rounded-full blur-lg opacity-70" style={{ background: c.ring }} />
                <div className="relative w-16 h-16 rounded-2xl bg-black/30 border border-white/15 flex items-center justify-center overflow-hidden">
                  {c.thumb ? (
                    <img src={c.thumb} alt="" className="w-full h-full object-contain select-none" loading="lazy" draggable={false} />
                  ) : (
                    <CaseItemArt art={best.art} size={40} />
                  )}
                </div>
              </div>
              <div className="text-sm font-extrabold text-white">{c.name}</div>
              <div className="text-[10px] text-slate-200/70 mb-2">{c.tagline}</div>
              <span className="w-full gradient-gold text-slate-900 text-xs font-bold py-1.5 rounded-lg">{c.price.toLocaleString('ru-RU')} <IzpIcon s={13} /></span>
            </button>
          );
        })}
      </div>

      {/* Inventory */}
      <div className="px-4 pt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5"><GiftIcon size={15} className="text-violet-400" /> Мои дропы</h3>
          <span className="text-[10px] text-slate-500">{inventory.length} шт.</span>
        </div>
        {bestInv.length === 0 ? (
          <div className="glass rounded-xl p-5 text-center text-xs text-slate-500">Пока пусто — открой первый кейс!</div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {bestInv.map((it, i) => {
              const meta = RARITY_META[it.rarity];
              return (
                <div key={i} className="glass rounded-xl p-2 flex flex-col items-center border" style={{ borderColor: `${meta.color}55` }}>
                  <ItemArt item={it} size={30} />
                  <span className="text-[9px] text-slate-400 mt-1 truncate w-full text-center"><ItemName text={it.name} /></span>
                  <span className="text-[9px] font-mono font-bold" style={{ color: meta.color }}>{it.value} <IzpIcon s={9} /></span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Opening modal */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={close}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 26 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-md rounded-3xl glass-strong border border-white/10 p-5 overflow-hidden"
            >
              {phase !== 'spinning' && (
                <button onClick={close} className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-slate-800/70 flex items-center justify-center text-slate-300 z-10">
                  <X size={16} />
                </button>
              )}
              <h3 className="text-center text-lg font-extrabold text-white mb-1">{active.name}</h3>
              <p className="text-center text-[11px] text-slate-400 mb-4">{phase === 'result' ? 'Твой дроп!' : 'Крутим…'}</p>

              {/* Reel */}
              <div ref={viewportRef} className="relative h-32 rounded-2xl bg-black/40 border border-white/10 overflow-hidden">
                {/* center marker */}
                <div className="absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[3px] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-300 z-20 shadow-[0_0_12px_rgba(245,158,11,0.9)]" />
                <div className="absolute left-1/2 -translate-x-1/2 top-0 z-20 border-l-[7px] border-r-[7px] border-t-[9px] border-l-transparent border-r-transparent border-t-amber-400" />
                <div className="absolute left-1/2 -translate-x-1/2 bottom-0 z-20 border-l-[7px] border-r-[7px] border-b-[9px] border-l-transparent border-r-transparent border-b-amber-400" />
                <motion.div
                  className="absolute top-0 bottom-0 flex items-center gap-2 px-1"
                  animate={{ x: offset }}
                  transition={phase === 'spinning' ? { duration: 5, ease: [0.15, 0.85, 0.15, 1] } : { duration: 0 }}
                >
                  {reel.map((it, i) => {
                    const meta = RARITY_META[it.rarity];
                    return (
                      <div key={i} className="shrink-0 w-24 h-28 rounded-xl flex flex-col items-center justify-center border"
                        style={{ borderColor: `${meta.color}66`, background: `linear-gradient(160deg, ${meta.color}22, transparent)` }}>
                        <ItemArt item={it} size={46} />
                        <span className="text-[9px] mt-1 font-mono font-bold" style={{ color: meta.color }}>{it.value} <IzpIcon s={9} /></span>
                      </div>
                    );
                  })}
                </motion.div>
              </div>

              {/* Result */}
              <AnimatePresence>
                {phase === 'result' && won && (
                  <motion.div
                    initial={{ opacity: 0, y: 16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    className="mt-4 text-center"
                  >
                    <div className="inline-flex flex-col items-center px-6 py-3 rounded-2xl border"
                      style={{ borderColor: RARITY_META[won.rarity].color, background: `${RARITY_META[won.rarity].color}1a`, boxShadow: `0 0 28px ${RARITY_META[won.rarity].glow}` }}>
                      <ItemArt item={won} size={56} />
                      <span className="text-sm font-extrabold text-white mt-1"><ItemName text={won.name} /></span>
                      <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: RARITY_META[won.rarity].color }}>{RARITY_META[won.rarity].label}</span>
                      <span className="font-mono text-amber-400 font-bold mt-0.5">+{won.value.toLocaleString('ru-RU')} <IzpIcon s={13} /></span>
                    </div>
                    {won.withdrawable && (
                      <button
                        onClick={() => {
                          notifyBot('withdraw_request', { item: won.name, rarity: won.rarity, value: won.value, type: won.name.includes('Premium') ? 'premium' : won.name.includes('Stars') || won.name.includes('звёзд') ? 'stars' : 'gift' });
                          dispatch({ type: 'SET_TOAST', payload: { message: 'Заявка на вывод создана! Проверь бота', type: 'success' } });
                        }}
                        className="w-full mt-3 py-2.5 rounded-xl bg-violet-600/30 border border-violet-400/40 text-violet-200 text-sm font-bold btn-press"
                      >
                        Вывести подарок
                      </button>
                    )}
                    <div className="flex gap-2 mt-4">
                      <button onClick={close} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold btn-press">Забрать</button>
                      <button onClick={() => open(active)} disabled={!active.free && state.currency.izp < active.price}
                        className="flex-1 py-2.5 rounded-xl gradient-gold text-slate-900 text-sm font-bold btn-press disabled:opacity-40">
                        Ещё раз
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Drop table preview while spinning/idle */}
              {phase === 'spinning' && (
                <div className="mt-4 flex items-center justify-center gap-1 text-[11px] text-slate-400">
                  <StarLucide size={12} className="text-amber-400 animate-pulse" /> Удачи!
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
