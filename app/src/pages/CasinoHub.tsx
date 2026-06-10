import { useState } from 'react';
import { useGame } from '@/context/GameContext';
import { SlotsPage } from './SlotsPage';
import { RoulettePage } from './RoulettePage';
import { CrashPage } from './CrashPage';
import { DicePage } from './DicePage';
import { PokerPage } from './PokerPage';
import { BlackjackPage } from './BlackjackPage';
import { DurakPage } from './DurakPage';
import { PaymentPage } from './PaymentPage';
import { AdBanner } from '@/components/AdBanner';
import { SportPage } from './SportPage';
import { ArrowLeft, TrendingUp } from 'lucide-react';
import { trpc } from '@/providers/trpc';

type CasinoGame = 'hub' | 'slots' | 'roulette' | 'crash' | 'dice' | 'poker' | 'blackjack' | 'durak' | 'sport' | 'payment';

const games = [
  {
    id: 'slots' as CasinoGame,
    name: 'Слоты',
    subtitle: 'Spin & Win',
    description: 'Классические слоты с большими множителями',
    image: '/images/icon_slots.png',
    gradient: 'from-violet-600/20 to-purple-600/20',
    glow: 'shadow-violet-500/20',
    borderColor: 'border-violet-500/30',
  },
  {
    id: 'roulette' as CasinoGame,
    name: 'Рулетка',
    subtitle: 'European Roulette',
    description: 'Классическая европейская рулетка',
    image: '/images/icon_roulette.png',
    gradient: 'from-red-600/20 to-rose-600/20',
    glow: 'shadow-red-500/20',
    borderColor: 'border-red-500/30',
  },
  {
    id: 'crash' as CasinoGame,
    name: 'Крэш',
    subtitle: 'Crash Multiplier',
    description: 'Успей забрать до краша!',
    image: '/images/icon_crash.png',
    gradient: 'from-cyan-600/20 to-blue-600/20',
    glow: 'shadow-cyan-500/20',
    borderColor: 'border-cyan-500/30',
  },
  {
    id: 'dice' as CasinoGame,
    name: 'Дайс',
    subtitle: 'Over/Under',
    description: 'Угадай больше или меньше',
    image: '/images/icon_dice.png',
    gradient: 'from-green-600/20 to-emerald-600/20',
    glow: 'shadow-green-500/20',
    borderColor: 'border-green-500/30',
  },
  {
    id: 'poker' as CasinoGame,
    name: 'Покер',
    subtitle: 'Texas Hold\'em',
    description: 'Покер против бота и игроков',
    image: '/images/icon_poker.png',
    gradient: 'from-amber-600/20 to-orange-600/20',
    glow: 'shadow-amber-500/20',
    borderColor: 'border-amber-500/30',
  },
  {
    id: 'blackjack' as CasinoGame,
    name: 'Блэкджек',
    subtitle: '21 очко',
    description: 'Классический блэкджек против дилера',
    image: '/images/icon_blackjack.png',
    gradient: 'from-teal-600/20 to-cyan-600/20',
    glow: 'shadow-teal-500/20',
    borderColor: 'border-teal-500/30',
  },
  {
    id: 'durak' as CasinoGame,
    name: 'Дурак',
    subtitle: 'Подкидной',
    description: 'Классический дурак против бота',
    image: '/images/icon_durak.png',
    gradient: 'from-orange-600/20 to-amber-600/20',
    glow: 'shadow-orange-500/20',
    borderColor: 'border-orange-500/30',
  },
  {
    id: 'sport' as CasinoGame,
    name: 'Ставки',
    subtitle: 'Live Betting',
    description: 'Ставки на спорт в реальном времени',
    image: '/images/icon_sport.png',
    gradient: 'from-emerald-600/20 to-green-600/20',
    glow: 'shadow-emerald-500/20',
    borderColor: 'border-emerald-500/30',
  },
];

export function CasinoHub() {
  const { state } = useGame();
  const [currentGame, setCurrentGame] = useState<CasinoGame>('hub');
  const { data: history } = trpc.casino.history.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });

  const rtp = state.casinoHistory.length > 0
    ? ((state.casinoHistory.reduce((acc, h) => acc + h.win, 0) / state.casinoHistory.reduce((acc, h) => acc + h.bet, 0)) * 100).toFixed(1)
    : '94.0';

  if (currentGame === 'slots') return <SlotsPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'roulette') return <RoulettePage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'crash') return <CrashPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'dice') return <DicePage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'poker') return <PokerPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'blackjack') return <BlackjackPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'durak') return <DurakPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'sport') return <SportPage onBack={() => setCurrentGame('hub')} />;
  if (currentGame === 'payment') return <PaymentPage onBack={() => setCurrentGame('hub')} />;

  return (
    <div className="flex flex-col min-h-full">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-violet-900/30 to-transparent" />
        <div className="relative px-4 pt-4 pb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gradient-primary flex items-center gap-2">
                <img src="/images/icon_slots.png" className="w-7 h-7 object-contain" alt="" /> Казино
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">Выберите игру и испытайте удачу</p>
            </div>
            <div className="glass rounded-xl px-3 py-2 text-center">
              <div className="flex items-center gap-1.5 mb-0.5">
                <TrendingUp size={12} className="text-green-400" />
                <span className="text-[10px] text-slate-400 uppercase">RTP</span>
              </div>
              <span className="font-mono text-sm text-green-400 font-bold">{rtp}%</span>
            </div>
          </div>
          <div className="glass rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <img src="/images/icon_izp.png" className="w-6 h-6 object-contain" alt="" />
              <div>
                <div className="text-[10px] text-slate-400 uppercase">Баланс IZP</div>
                <div className="font-mono text-lg text-amber-400 font-bold">{state.currency.izp.toLocaleString('ru-RU')}</div>
              </div>
            </div>
            <button 
              onClick={() => setCurrentGame('payment')}
              className="gradient-gold text-slate-900 px-4 py-2 rounded-lg text-sm font-semibold btn-press"
            >
              Пополнить
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 pb-3">
        <AdBanner />
      </div>

      <div className="px-4 pb-4">
        <div className="grid grid-cols-3 gap-2">
          {games.map((game) => (
            <button
              key={game.id}
              onClick={() => setCurrentGame(game.id)}
              className={`relative overflow-hidden rounded-xl border ${game.borderColor} bg-gradient-to-br ${game.gradient} p-2 text-center aspect-square flex flex-col items-center justify-center btn-press group`}
            >
              <div className={`absolute inset-0 ${game.glow} opacity-40 group-active:opacity-100 transition-opacity rounded-xl pointer-events-none`} />
              
              <div className="relative z-10 mb-1">
                <img 
                  src={game.image} 
                  alt={game.name} 
                  className="w-10 h-10 object-contain drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]" 
                />
              </div>
              
              <div className="relative z-10">
                <h3 className="text-[11px] font-bold text-slate-100 leading-tight">{game.name}</h3>
                <p className="text-[8px] text-slate-400 opacity-80">{game.subtitle}</p>
              </div>
              
              <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <ArrowLeft size={8} className="text-slate-400 rotate-180" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Game History */}
      {history && history.length > 0 && (
        <div className="px-4 pb-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">История игр</h3>
          <div className="space-y-2">
            {history.slice(0, 5).map((h: any) => (
              <div key={h.id} className="glass rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${
                    h.game === 'slots' ? 'bg-violet-500/20' :
                    h.game === 'roulette' ? 'bg-red-500/20' :
                    h.game === 'crash' ? 'bg-cyan-500/20' :
                    h.game === 'poker' ? 'bg-amber-500/20' :
                    h.game === 'blackjack' ? 'bg-teal-500/20' :
                    h.game === 'durak' ? 'bg-orange-500/20' :
                    'bg-green-500/20'
                  }`}>
                    <img src={
                      h.game === 'slots' ? '/images/icon_slots.png' :
                      h.game === 'roulette' ? '/images/icon_slots.png' :
                      h.game === 'crash' ? '/images/icon_crash.png' :
                      h.game === 'poker' ? '/images/icon_slots.png' :
                      h.game === 'blackjack' ? '/images/icon_dice.png' :
                      h.game === 'durak' ? '/images/icon_dice.png' :
                      '/images/icon_dice.png'
                    } className="w-5 h-5 object-contain" alt="" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-200 capitalize">{h.game}</div>
                    <div className="text-[10px] text-slate-500">Ставка: {Number(h.bet).toLocaleString('ru-RU')} 💎</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-mono text-sm font-bold ${Number(h.win) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {Number(h.win) > 0 ? '+' : ''}{Number(h.win).toLocaleString('ru-RU')}
                  </div>
                  <div className="text-[10px] text-slate-500">x{Number(h.multiplier).toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
