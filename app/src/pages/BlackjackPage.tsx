import { useState, useCallback } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, User, Bot, Timer } from 'lucide-react';
import { CardPng, CardBackPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

interface Card {
  suit: string;
  rank: string;
  hidden?: boolean;
}

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getCardValue(card: Card): string {
  return `${card.rank}${card.suit}`;
}


function calculateHandValue(cards: Card[]): number {
  let value = 0;
  let aces = 0;
  for (const card of cards) {
    if (card.hidden) continue;
    if (card.rank === 'A') {
      aces++;
      value += 11;
    } else if (['J', 'Q', 'K'].includes(card.rank)) {
      value += 10;
    } else {
      value += parseInt(card.rank);
    }
  }
  while (value > 21 && aces > 0) {
    value -= 10;
    aces--;
  }
  return value;
}

function BlackjackCard({ card }: { card: Card }) {
  if (card.hidden) {
    return <CardBackPng width={64} height={96} className="animate-deal-card" />;
  }
  return <CardPng rank={card.rank} suit={card.suit} width={64} height={96} className="animate-deal-card" />;
}

export function BlackjackPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'dealer' | 'ended'>('idle');
  const [playerCards, setPlayerCards] = useState<Card[]>([]);
  const [dealerCards, setDealerCards] = useState<Card[]>([]);
  const [deck, setDeck] = useState<Card[]>([]);
  const [result, setResult] = useState('');
  const [playerBust, setPlayerBust] = useState(false);
  const [canSplit, setCanSplit] = useState(false);
  const [canDouble, setCanDouble] = useState(false);

  const playerValue = calculateHandValue(playerCards);
  const dealerValue = calculateHandValue(dealerCards);

  const startGame = useCallback(() => {
    if (state.currency.izp < bet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: bet } });

    const newDeck = createDeck();
    const pCards = [newDeck.pop()!, newDeck.pop()!];
    const dCards = [newDeck.pop()!, { ...newDeck.pop()!, hidden: true }];

    setDeck(newDeck);
    setPlayerCards(pCards);
    setDealerCards(dCards);
    setGameState('playing');
    setResult('');
    setPlayerBust(false);
    setCanSplit(pCards[0].rank === pCards[1].rank);
    setCanDouble(true);

    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }

    // Check blackjack
    if (calculateHandValue(pCards) === 21) {
      handleStand(dCards, newDeck);
    }
  }, [bet, state.currency.izp]);

  const handleHit = () => {
    const newCard = deck.pop()!;
    const newCards = [...playerCards, newCard];
    setPlayerCards(newCards);
    setDeck(deck.slice());
    setCanDouble(false);
    setCanSplit(false);

    if (calculateHandValue(newCards) > 21) {
      setPlayerBust(true);
      setGameState('ended');
      setResult('Перебор! Дилер победил');
      dispatch({
        type: 'ADD_CASINO_HISTORY',
        payload: {
          id: `bj_${Date.now()}`,
          game: 'blackjack',
          bet,
          win: 0,
          multiplier: 0,
          timestamp: Date.now(),
        },
      });
    }
  };

  const handleDouble = () => {
    if (state.currency.izp < bet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP для удвоения!', type: 'error' } });
      return;
    }
    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: bet } });
    const newCard = deck.pop()!;
    const newCards = [...playerCards, newCard];
    setPlayerCards(newCards);
    setDeck(deck.slice());
    setCanDouble(false);

    if (calculateHandValue(newCards) > 21) {
      setPlayerBust(true);
      setGameState('ended');
      setResult('Перебор! Дилер победил');
      dispatch({
        type: 'ADD_CASINO_HISTORY',
        payload: {
          id: `bj_${Date.now()}`,
          game: 'blackjack',
          bet: bet * 2,
          win: 0,
          multiplier: 0,
          timestamp: Date.now(),
        },
      });
    } else {
      handleStand(dealerCards, deck, bet * 2);
    }
  };

  const handleStand = (currentDealerCards?: Card[], currentDeck?: Card[], actualBet?: number) => {
    const dCards = currentDealerCards || dealerCards;
    const dDeck = currentDeck || deck;
    const currentBet = actualBet || bet;

    // Reveal dealer's hidden card
    const revealedDealer = dCards.map(c => ({ ...c, hidden: false }));
    setDealerCards(revealedDealer);
    setGameState('dealer');

    // Dealer draws until 17
    let newDealerCards: Card[] = [...revealedDealer];
    let newDeck = [...dDeck];

    const animateDealer = () => {
      if (calculateHandValue(newDealerCards) < 17) {
        setTimeout(() => {
          const card = newDeck.pop()!;
          newDealerCards = [...newDealerCards, card];
          setDealerCards([...newDealerCards]);
          setDeck([...newDeck]);
          newDeck = [...newDeck];
          animateDealer();
        }, 600);
      } else {
        // Determine winner
        const dVal = calculateHandValue(newDealerCards);
        const pVal = calculateHandValue(playerCards);
        let res = '';
        let winAmount = 0;

        if (dVal > 21) {
          winAmount = currentBet * 2;
          res = `Дилер перебор! Вы победили! +${winAmount}`;
        } else if (pVal > dVal) {
          winAmount = currentBet * 2;
          res = `Вы победили! ${pVal} vs ${dVal} +${winAmount}`;
        } else if (dVal > pVal) {
          res = `Дилер победил! ${dVal} vs ${pVal}`;
        } else {
          winAmount = currentBet;
          res = `Ничья! Возврат ${winAmount}`;
        }

        if (winAmount > 0) {
          dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: winAmount } });
        }

        setResult(res);
        setGameState('ended');

        dispatch({
          type: 'ADD_CASINO_HISTORY',
          payload: {
            id: `bj_${Date.now()}`,
            game: 'blackjack',
            bet: currentBet,
            win: winAmount,
            multiplier: winAmount / currentBet,
            timestamp: Date.now(),
          },
        });

        if (winAmount > 0 && (window as any).Telegram?.WebApp?.HapticFeedback) {
          (window as any).Telegram.WebApp.HapticFeedback.notificationOccurred('success');
        }
      }
    };

    animateDealer();
  };

  return (
    <div className="flex flex-col min-h-full">
      <style>{`
        @keyframes dealCard { 0% { transform: translateY(-50px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
        .animate-deal-card { animation: dealCard 0.35s ease-out; }
      `}</style>

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-cyan flex items-center gap-2">
            <img src="/images/icon_blackjack.png" className="w-6 h-6 object-contain" alt="" /> Блэкджек
          </h1>
          <p className="text-[10px] text-slate-500">21 очко против дилера</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Bet */}
      {gameState === 'idle' && (
        <div className="px-4 pb-3">
          <div className="glass rounded-xl p-3">
            <label className="text-xs text-slate-400 block mb-2">Ставка</label>
            <input
              type="range" min={1} max={100} value={bet}
              onChange={(e) => setBet(Number(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-full appearance-none accent-cyan-500"
            />
            <p className="text-center text-sm text-amber-400 font-mono mt-2">{bet} IZP</p>
          </div>
        </div>
      )}

      {/* Game table */}
      <div className="px-4 pb-3">
        <div className="glass rounded-2xl p-4 border border-cyan-500/20 relative" style={{ background: 'linear-gradient(135deg, #1a3a2f 0%, #0d2818 100%)' }}>
          {/* Dealer */}
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-2">
              <Bot size={14} className="text-slate-400" />
              <span className="text-sm font-bold text-slate-300">Дилер</span>
              {gameState !== 'idle' && (
                <span className="text-xs text-amber-400 font-mono ml-2">{dealerValue}</span>
              )}
            </div>
            <div className="flex justify-center gap-2 min-h-[96px]">
              {gameState === 'idle' ? (
                <div className="w-16 h-24 rounded-xl border-2 border-dashed border-slate-600 flex items-center justify-center">
                  <span className="text-slate-600 text-xs">?</span>
                </div>
              ) : (
                dealerCards.map((c, i) => <BlackjackCard key={i} card={c} />)
              )}
            </div>
          </div>

          {/* Table center */}
          {result && (
            <div className="text-center mb-4 animate-bounce-in">
              <div className="glass rounded-xl p-3 border border-amber-500/30">
                <p className={`text-lg font-bold ${result.includes('победили') || result.includes('победила') ? 'text-emerald-400' : result.includes('Ничья') ? 'text-amber-400' : 'text-red-400'}`}>
                  {result}
                </p>
              </div>
            </div>
          )}

          {/* Player */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <User size={14} className="text-violet-400" />
              <span className="text-sm font-bold text-slate-200">Вы</span>
              {gameState !== 'idle' && (
                <span className="text-xs text-amber-400 font-mono ml-2">{playerValue}</span>
              )}
              {playerBust && <span className="text-xs text-red-400 font-bold ml-2">БУСТ!</span>}
            </div>
            <div className="flex justify-center gap-2 min-h-[96px]">
              {gameState === 'idle' ? (
                <div className="w-16 h-24 rounded-xl border-2 border-dashed border-slate-600 flex items-center justify-center">
                  <span className="text-slate-600 text-xs">?</span>
                </div>
              ) : (
                playerCards.map((c, i) => <BlackjackCard key={i} card={c} />)
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="px-4 pb-6">
        {gameState === 'idle' && (
          <button onClick={startGame}
            className="w-full py-4 rounded-2xl gradient-cyan text-slate-900 font-bold text-lg btn-press shadow-lg shadow-cyan-500/20">
            РАЗДАТЬ ЗА {bet} IZP
          </button>
        )}

        {gameState === 'playing' && !playerBust && (
          <div className="flex gap-2 animate-slide-down">
            <button onClick={handleHit}
              className="flex-1 py-3 rounded-xl gradient-primary text-white font-bold btn-press text-lg">
              HIT
            </button>
            <button onClick={() => handleStand()}
              className="flex-1 py-3 rounded-xl gradient-amber text-slate-900 font-bold btn-press text-lg">
              STAND
            </button>
            {canDouble && (
              <button onClick={handleDouble}
                className="flex-1 py-3 rounded-xl bg-blue-500 text-white font-bold btn-press text-sm">
                DOUBLE
              </button>
            )}
          </div>
        )}

        {gameState === 'ended' && (
          <button onClick={startGame}
            className="w-full py-4 rounded-2xl gradient-cyan text-slate-900 font-bold text-lg btn-press animate-fade-in">
            Играть снова ({bet} IZP)
          </button>
        )}
      </div>
    </div>
  );
}
