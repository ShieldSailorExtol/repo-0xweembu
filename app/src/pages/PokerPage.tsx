import { useState, useCallback, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Users, Bot, Timer, MessageSquare } from 'lucide-react';
import { CardPng, CardBackPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
}

// Card types
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

interface Card {
  suit: string;
  rank: string;
  hidden?: boolean;
}

interface Player {
  id: string;
  name: string;
  isBot: boolean;
  cards: Card[];
  chips: number;
  bet: number;
  folded: boolean;
  allIn: boolean;
  aggression: 'tight' | 'loose' | 'random';
  avatar: string;
}

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  // Fisher-Yates shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getCardValue(card: Card): string {
  return `${card.rank}${card.suit}`;
}

function PokerCard({ card, small = false }: { card: Card; small?: boolean }) {
  const w = small ? 40 : 56;
  const h = small ? 56 : 80;
  if (card.hidden) {
    return <CardBackPng width={w} height={h} />;
  }
  return <CardPng rank={card.rank} suit={card.suit} width={w} height={h} className="animate-deal-card" />;
}

export function PokerPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [gameState, setGameState] = useState<'idle' | 'dealing' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown'>('idle');
  const [players, setPlayers] = useState<Player[]>([]);
  const [communityCards, setCommunityCards] = useState<Card[]>([]);
  const [deck, setDeck] = useState<Card[]>([]);
  const [pot, setPot] = useState(0);
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [dealerPos, setDealerPos] = useState(0);
  const [messages, setMessages] = useState<string[]>([]);
  const [handResult, setHandResult] = useState('');

  const addMessage = (msg: string) => {
    setMessages(prev => [msg, ...prev].slice(0, 20));
  };

  const initGame = useCallback(() => {
    const newDeck = createDeck();
    const botNames = ['Bot Alex', 'Bot Kate', 'Bot Mike', 'Bot Sara'];
    const botAggressions: Array<'tight' | 'loose' | 'random'> = ['tight', 'loose', 'random', 'loose'];

    const newPlayers: Player[] = [
      {
        id: 'human',
        name: 'Вы',
        isBot: false,
        cards: [newDeck.pop()!, newDeck.pop()!],
        chips: 1000,
        bet: 0,
        folded: false,
        allIn: false,
        aggression: 'loose',
        avatar: '/images/icon_iz.png',
      },
    ];

    for (let i = 0; i < 3; i++) {
      newPlayers.push({
        id: `bot_${i}`,
        name: botNames[i],
        isBot: true,
        cards: [{ ...newDeck.pop()!, hidden: true }, { ...newDeck.pop()!, hidden: true }],
        chips: 1000,
        bet: 0,
        folded: false,
        allIn: false,
        aggression: botAggressions[i],
        avatar: '/images/icon_iz.png',
      });
    }

    setPlayers(newPlayers);
    setCommunityCards([]);
    setDeck(newDeck);
    setPot(0);
    setCurrentPlayer(0);
    setGameState('preflop');
    setMessages([]);
    setHandResult('');
    addMessage('Раздача началась! Ваш ход.');

    if ((window as any).Telegram?.WebApp?.HapticFeedback) {
      (window as any).Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }
  }, []);

  const botAction = useCallback((playerIdx: number) => {
    const player = players[playerIdx];
    if (!player || !player.isBot || player.folded || player.allIn) return;

    setTimeout(() => {
      const rand = Math.random();
      const aggressionFactor = player.aggression === 'tight' ? 0.3 : player.aggression === 'loose' ? 0.7 : 0.5;

      if (rand < 0.15 * (1 - aggressionFactor)) {
        // Fold
        setPlayers(prev => prev.map((p, i) => i === playerIdx ? { ...p, folded: true } : p));
        addMessage(`${player.name} пасует`);
      } else if (rand < 0.5 + aggressionFactor * 0.3) {
        // Call / Check
        const callAmount = Math.max(0, bet - player.bet);
        if (callAmount > player.chips) {
          setPlayers(prev => prev.map((p, i) => i === playerIdx ? { ...p, allIn: true, bet: p.bet + p.chips, chips: 0 } : p));
          setPot(prev => prev + player.chips);
          addMessage(`${player.name} ALL-IN!`);
        } else {
          setPlayers(prev => prev.map((p, i) => i === playerIdx ? { ...p, chips: p.chips - callAmount, bet: p.bet + callAmount } : p));
          setPot(prev => prev + callAmount);
          addMessage(callAmount > 0 ? `${player.name} уравнивает ${callAmount}` : `${player.name} чек`);
        }
      } else {
        // Raise
        const raiseAmount = Math.min(bet + Math.floor(Math.random() * 50) + 20, player.chips);
        const actualRaise = raiseAmount - player.bet;
        setPlayers(prev => prev.map((p, i) => i === playerIdx ? { ...p, chips: p.chips - actualRaise, bet: raiseAmount } : p));
        setPot(prev => prev + actualRaise);
        setBet(raiseAmount);
        addMessage(`${player.name} повышает до ${raiseAmount}`);
      }

      nextPlayer();
    }, 800);
  }, [players, bet]);

  const nextPlayer = useCallback(() => {
    setCurrentPlayer(prev => {
      let next = (prev + 1) % players.length;
      let attempts = 0;
      while ((players[next]?.folded || players[next]?.allIn) && attempts < players.length) {
        next = (next + 1) % players.length;
        attempts++;
      }
      return next;
    });
  }, [players]);

  useEffect(() => {
    if (gameState !== 'idle' && players[currentPlayer]?.isBot) {
      botAction(currentPlayer);
    }
  }, [currentPlayer, gameState]);

  const handlePlayerAction = (action: 'fold' | 'call' | 'raise') => {
    const player = players[0];
    if (!player || player.folded || currentPlayer !== 0) return;

    if (action === 'fold') {
      setPlayers(prev => prev.map((p, i) => i === 0 ? { ...p, folded: true } : p));
      addMessage('Вы пасуете');
      endHand();
      return;
    }

    if (action === 'call') {
      const callAmount = Math.max(0, bet - player.bet);
      if (callAmount > player.chips) {
        setPlayers(prev => prev.map((p, i) => i === 0 ? { ...p, allIn: true, bet: p.bet + p.chips, chips: 0 } : p));
        setPot(prev => prev + player.chips);
        addMessage('Вы ALL-IN!');
      } else {
        setPlayers(prev => prev.map((p, i) => i === 0 ? { ...p, chips: p.chips - callAmount, bet: p.bet + callAmount } : p));
        setPot(prev => prev + callAmount);
        addMessage(callAmount > 0 ? `Уравниваете ${callAmount}` : 'Чек');
      }
    }

    if (action === 'raise') {
      const raiseAmount = Math.min(bet + 20, player.chips);
      const actualRaise = raiseAmount - player.bet;
      setPlayers(prev => prev.map((p, i) => i === 0 ? { ...p, chips: p.chips - actualRaise, bet: raiseAmount } : p));
      setPot(prev => prev + actualRaise);
      setBet(raiseAmount);
      addMessage(`Повышаете до ${raiseAmount}`);
    }

    advanceStage();
  };

  const advanceStage = () => {
    if (gameState === 'preflop') {
      setGameState('flop');
      const newCards = [deck.pop()!, deck.pop()!, deck.pop()!];
      setCommunityCards(newCards);
      setDeck(prev => prev.slice(3));
      addMessage('Флоп: ' + newCards.map(c => getCardValue(c)).join(' '));
    } else if (gameState === 'flop') {
      setGameState('turn');
      const newCard = deck.pop()!;
      setCommunityCards(prev => [...prev, newCard]);
      setDeck(prev => prev.slice(1));
      addMessage('Терн: ' + getCardValue(newCard));
    } else if (gameState === 'turn') {
      setGameState('river');
      const newCard = deck.pop()!;
      setCommunityCards(prev => [...prev, newCard]);
      setDeck(prev => prev.slice(1));
      addMessage('Ривер: ' + getCardValue(newCard));
    } else if (gameState === 'river') {
      setGameState('showdown');
      // Reveal bot cards
      setPlayers(prev => prev.map(p => p.isBot ? { ...p, cards: p.cards.map(c => ({ ...c, hidden: false })) } : p));
      const winner = determineWinner();
      setHandResult(winner);
      addMessage(winner);

      // Award pot
      if (!players[0].folded) {
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: pot } });
      }
    }
  };

  const determineWinner = (): string => {
    const activePlayers = players.filter(p => !p.folded);
    if (activePlayers.length === 0) return 'Все спасовались';
    if (activePlayers.length === 1) return `${activePlayers[0].name} побеждает!`;
    // Simplified winner
    return `${activePlayers[Math.floor(Math.random() * activePlayers.length)].name} побеждает showdown!`;
  };

  const endHand = () => {
    setTimeout(() => {
      setGameState('idle');
    }, 2000);
  };

  const isPlayerTurn = currentPlayer === 0 && gameState !== 'idle' && gameState !== 'showdown';

  return (
    <div className="flex flex-col min-h-full">
      <style>{`
        @keyframes dealCard { 0% { transform: translateY(-60px) rotateY(90deg); opacity: 0; } 100% { transform: translateY(0) rotateY(0); opacity: 1; } }
        .animate-deal-card { animation: dealCard 0.4s ease-out; }
      `}</style>

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-amber flex items-center gap-2">
            <img src="/images/icon_poker.png" className="w-6 h-6 object-contain" alt="" /> Покер
          </h1>
          <p className="text-[10px] text-slate-500">Texas Hold'em vs Боты</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Game area */}
      <div className="px-4 pb-3">
        <div className="glass rounded-2xl p-4 border border-amber-500/20">
          {/* Pot */}
          <div className="text-center mb-3">
            <span className="text-xs text-slate-500">Банк</span>
            <p className="text-2xl font-bold text-amber-400 font-mono flex items-center justify-center gap-1">
              {pot} <img src="/images/icon_izp.png" className="w-5 h-5 object-contain" alt="" />
            </p>
          </div>

          {/* Bots */}
          <div className="flex justify-center gap-4 mb-4">
            {players.slice(1).map((p, i) => (
              <div key={p.id} className={`text-center ${p.folded ? 'opacity-50' : ''}`}>
                <div className="flex gap-1 mb-1">
                  {p.cards.map((c, ci) => (
                    <PokerCard key={ci} card={c} small />
                  ))}
                </div>
                <div className="flex items-center justify-center gap-1">
                  <Bot size={10} className="text-slate-500" />
                  <span className="text-[10px] text-slate-400">{p.name}</span>
                </div>
                <span className="text-[10px] text-amber-400 font-mono">{p.chips}</span>
                {p.folded && <span className="text-[10px] text-red-400 block">FOLD</span>}
              </div>
            ))}
          </div>

          {/* Community cards */}
          <div className="flex justify-center gap-1 mb-4">
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i}>
                {communityCards[i] ? (
                  <PokerCard card={communityCards[i]} />
                ) : (
                  <div className="w-14 h-20 rounded-lg bg-slate-800/50 border border-white/5" />
                )}
              </div>
            ))}
          </div>

          {/* Player */}
          {gameState !== 'idle' && players[0] && (
            <div className="text-center">
              <div className="flex justify-center gap-2 mb-2">
                {players[0].cards.map((c, i) => (
                  <PokerCard key={i} card={c} />
                ))}
              </div>
              <div className="flex items-center justify-center gap-1">
                <Users size={12} className="text-violet-400" />
                <span className="text-sm font-bold text-slate-200">{players[0].name}</span>
                <span className="text-xs text-amber-400 font-mono ml-2">{players[0].chips}</span>
              </div>
              {isPlayerTurn && (
                <div className="flex items-center justify-center gap-1 mt-1">
                  <Timer size={12} className="text-amber-400 animate-pulse" />
                  <span className="text-xs text-amber-400">Ваш ход!</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      {gameState === 'idle' && (
        <div className="px-4 pb-3">
          <button onClick={initGame}
            className="w-full py-4 rounded-2xl gradient-amber text-slate-900 font-bold text-lg btn-press">
            Начать игру
          </button>
        </div>
      )}

      {isPlayerTurn && (
        <div className="px-4 pb-3 animate-slide-down">
          <div className="glass rounded-xl p-3">
            <div className="flex gap-2">
              <button onClick={() => handlePlayerAction('fold')}
                className="flex-1 py-3 rounded-xl bg-red-500/20 text-red-400 font-bold btn-press">FOLD</button>
              <button onClick={() => handlePlayerAction('call')}
                className="flex-1 py-3 rounded-xl bg-blue-500/20 text-blue-400 font-bold btn-press">
                {bet > (players[0]?.bet || 0) ? `CALL ${bet}` : 'CHECK'}
              </button>
              <button onClick={() => handlePlayerAction('raise')}
                className="flex-1 py-3 rounded-xl bg-amber-500/20 text-amber-400 font-bold btn-press">RAISE</button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="px-4 pb-3">
        <div className="glass rounded-xl p-3 max-h-32 overflow-y-auto hide-scrollbar">
          <div className="flex items-center gap-1 mb-2">
            <MessageSquare size={12} className="text-slate-500" />
            <span className="text-xs text-slate-500">Лог игры</span>
          </div>
          {messages.map((msg, i) => (
            <p key={i} className="text-xs text-slate-400 py-0.5">{msg}</p>
          ))}
          {messages.length === 0 && <p className="text-xs text-slate-600">Начните игру...</p>}
        </div>
      </div>

      {/* Showdown result */}
      {handResult && (
        <div className="px-4 pb-3">
          <div className="glass rounded-xl p-4 text-center border border-amber-500/30 animate-bounce-in">
            <p className="text-lg font-bold text-amber-400">{handResult}</p>
            {pot > 0 && <p className="text-sm text-emerald-400 mt-1">+{pot} IZP</p>}
          </div>
        </div>
      )}

      <div className="pb-20" />
    </div>
  );
}
