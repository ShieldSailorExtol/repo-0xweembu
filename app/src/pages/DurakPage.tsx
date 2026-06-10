import { useState, useCallback } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Swords, Shield, SkipForward, RotateCcw } from 'lucide-react';
import { CardPng, CardBackPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

interface Card {
  suit: string;
  rank: string;
  id: string;
}

interface GamePlayer {
  id: string;
  name: string;
  isBot: boolean;
  hand: Card[];
  cardCount: number;
}

const RANK_ORDER: Record<string, number> = {
  '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, id: `${rank}_${suit}` });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function getSuitColor(suit: string): string {
  return suit === '♥' || suit === '♦' ? '#ef4444' : '#94a3b8';
}

function canBeat(attacking: Card, defending: Card, trumpSuit: string): boolean {
  if (defending.suit === trumpSuit && attacking.suit !== trumpSuit) return true;
  if (defending.suit === attacking.suit && RANK_ORDER[defending.rank] > RANK_ORDER[attacking.rank]) return true;
  return false;
}

function DurakCardView({ card, onClick, selected, disabled }: { card: Card; onClick?: () => void; selected?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg shadow-lg transition-all btn-press overflow-hidden ${
        selected ? 'ring-2 ring-amber-400 scale-105' : ''
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
      style={{ height: '72px', width: '48px' }}
    >
      <CardPng rank={card.rank} suit={card.suit} width={48} height={72} />
    </button>
  );
}

function CardBack() {
  return <CardBackPng width={48} height={72} />;
}

export function DurakPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [bet, setBet] = useState(10);
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [deck, setDeck] = useState<Card[]>([]);
  const [trumpSuit, setTrumpSuit] = useState('');
  const [trumpCard, setTrumpCard] = useState<Card | null>(null);
  const [players, setPlayers] = useState<GamePlayer[]>([]);
  const [tableCards, setTableCards] = useState<{ attack: Card; defense?: Card }[]>([]);
  const [currentAttacker, setCurrentAttacker] = useState(0);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [phase, setPhase] = useState<'attack' | 'defense'>('attack');
  const [result, setResult] = useState('');
  const [discardPile, setDiscardPile] = useState<Card[]>([]);

  const initGame = useCallback(() => {
    if (state.currency.izp < bet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: bet } });

    const newDeck = createDeck();
    const trump = newDeck[newDeck.length - 1];
    setTrumpSuit(trump.suit);
    setTrumpCard(trump);

    // Deal 6 cards each
    const pHand: Card[] = [];
    const bHand: Card[] = [];
    for (let i = 0; i < 6; i++) {
      pHand.push(newDeck.pop()!);
      bHand.push(newDeck.pop()!);
    }

    setPlayers([
      { id: 'human', name: 'Вы', isBot: false, hand: pHand, cardCount: 6 },
      { id: 'bot', name: 'Bot', isBot: true, hand: bHand, cardCount: 6 },
    ]);
    setDeck(newDeck);
    setTableCards([]);
    setCurrentAttacker(0);
    setPhase('attack');
    setGameState('playing');
    setResult('');
    setDiscardPile([]);
  }, [bet, state.currency.izp]);

  const botPlay = useCallback(() => {
    const bot = players[1];
    if (!bot || bot.hand.length === 0) return;

    setTimeout(() => {
      if (phase === 'defense' && tableCards.length > 0 && !tableCards[tableCards.length - 1].defense) {
        // Defend
        const lastAttack = tableCards[tableCards.length - 1].attack;
        const defendCard = bot.hand.find(c => canBeat(lastAttack, c, trumpSuit));

        if (defendCard) {
          setTableCards(prev => prev.map((tc, i) => i === prev.length - 1 ? { ...tc, defense: defendCard } : tc));
          setPlayers(prev => prev.map(p => p.id === 'bot' ? { ...p, hand: p.hand.filter(c => c.id !== defendCard.id), cardCount: p.hand.length - 1 } : p));
          setPhase('attack');
        } else {
          // Take cards
          const allCards = tableCards.flatMap(tc => [tc.attack, tc.defense]).filter(Boolean) as Card[];
          setPlayers(prev => prev.map(p => p.id === 'bot' ? { ...p, hand: [...p.hand, ...allCards], cardCount: p.hand.length + allCards.length } : p));
          setTableCards([]);
          setPhase('attack');
        }
      } else if (phase === 'attack' && tableCards.length < 6) {
        // Attack
        if (bot.hand.length > 0) {
          const attackCard = bot.hand[0];
          setTableCards(prev => [...prev, { attack: attackCard }]);
          setPlayers(prev => prev.map(p => p.id === 'bot' ? { ...p, hand: p.hand.filter(c => c.id !== attackCard.id), cardCount: p.hand.length - 1 } : p));
          setPhase('defense');
        }
      }

      checkEnd();
    }, 800);
  }, [players, phase, tableCards, trumpSuit]);

  const checkEnd = () => {
    if (deck.length === 0) {
      const humanEmpty = players[0]?.hand.length === 0;
      const botEmpty = players[1]?.hand.length === 0;
      if (humanEmpty && !botEmpty) {
        setResult('Вы победили! +50 IZP');
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: 50 } });
        setGameState('ended');
      } else if (botEmpty && !humanEmpty) {
        setResult('Bot победил!');
        setGameState('ended');
      } else if (humanEmpty && botEmpty) {
        setResult('Ничья! Возврат ставки');
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: bet } });
        setGameState('ended');
      }
    }
  };

  const handlePlayerAttack = (card: Card) => {
    if (phase !== 'attack' || currentAttacker !== 0) return;

    // Check if card rank is on table
    if (tableCards.length > 0) {
      const ranksOnTable = new Set(tableCards.flatMap(tc => [tc.attack.rank, tc.defense?.rank].filter(Boolean)));
      if (!ranksOnTable.has(card.rank)) {
        dispatch({ type: 'SET_TOAST', payload: { message: 'Можно подкидывать только карты того же достоинства!', type: 'error' } });
        return;
      }
    }

    setTableCards(prev => [...prev, { attack: card }]);
    setPlayers(prev => prev.map(p => p.id === 'human' ? { ...p, hand: p.hand.filter(c => c.id !== card.id), cardCount: p.hand.length - 1 } : p));
    setSelectedCard(null);
    setPhase('defense');
    setTimeout(() => botPlay(), 100);
  };

  const handlePlayerDefend = (card: Card) => {
    if (phase !== 'defense' || tableCards.length === 0) return;
    const lastAttack = tableCards[tableCards.length - 1].attack;

    if (!canBeat(lastAttack, card, trumpSuit)) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Эта карта не бьет!', type: 'error' } });
      return;
    }

    setTableCards(prev => prev.map((tc, i) => i === prev.length - 1 ? { ...tc, defense: card } : tc));
    setPlayers(prev => prev.map(p => p.id === 'human' ? { ...p, hand: p.hand.filter(c => c.id !== card.id), cardCount: p.hand.length - 1 } : p));
    setSelectedCard(null);
    setPhase('attack');
    setTimeout(() => botPlay(), 100);
  };

  const handleTake = () => {
    if (phase !== 'defense') return;
    const allCards = tableCards.flatMap(tc => [tc.attack, tc.defense]).filter(Boolean) as Card[];
    setPlayers(prev => prev.map(p => p.id === 'human' ? { ...p, hand: [...p.hand, ...allCards], cardCount: p.hand.length + allCards.length } : p));
    setTableCards([]);
    setPhase('attack');
    setTimeout(() => botPlay(), 100);
  };

  const handleBeat = () => {
    if (phase !== 'attack' || tableCards.length === 0) return;
    setDiscardPile(prev => [...prev, ...tableCards.flatMap(tc => [tc.attack, tc.defense]).filter(Boolean) as Card[]]);
    setTableCards([]);
    setPhase('attack');
    // Refill hands
    refillHands();
    setTimeout(() => botPlay(), 100);
  };

  const refillHands = () => {
    setPlayers(prev => prev.map(p => {
      const newHand = [...p.hand];
      while (newHand.length < 6 && deck.length > 0) {
        const card = deck.pop()!;
        newHand.push(card);
      }
      return { ...p, hand: newHand, cardCount: newHand.length };
    }));
    setDeck([...deck]);
  };

  const player = players[0];

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-amber flex items-center gap-2">
            <img src="/images/icon_durak.png" className="w-6 h-6 object-contain" alt="" /> Дурак
          </h1>
          <p className="text-[10px] text-slate-500">Подкидной | Козырь: {trumpSuit || '?'}</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Trump & deck info */}
      <div className="px-4 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {trumpCard && (
              <div className="text-sm" style={{ color: getSuitColor(trumpCard.suit) }}>
                Козырь: {trumpCard.rank}{trumpCard.suit}
              </div>
            )}
          </div>
          <div className="text-xs text-slate-500">Колода: {deck.length} | Сброс: {discardPile.length}</div>
        </div>
      </div>

      {/* Bot hand (card backs) */}
      <div className="px-4 pb-2">
        <div className="glass rounded-xl p-2">
          <p className="text-xs text-slate-500 mb-1">Bot ({players[1]?.cardCount || 0} карт)</p>
          <div className="flex gap-1 flex-wrap">
            {Array.from({ length: players[1]?.cardCount || 0 }).map((_, i) => (
              <CardBack key={i} />
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="px-4 py-2">
        <div className="glass rounded-xl p-3 min-h-[100px] border border-amber-500/20">
          <p className="text-xs text-slate-500 mb-2">
            Стол {phase === 'attack' ? '(Атака)' : '(Защита)'} | Карт: {tableCards.length}/6
          </p>
          {tableCards.length === 0 ? (
            <p className="text-xs text-slate-600 text-center py-4">Стол пуст</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {tableCards.map((tc, i) => (
                <div key={i} className="flex gap-1">
                  <DurakCardView card={tc.attack} disabled />
                  {tc.defense && <DurakCardView card={tc.defense} disabled />}
                  {!tc.defense && <div className="w-12 rounded-lg border-2 border-dashed border-slate-600" style={{ height: '72px', width: '48px' }} />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Player hand */}
      {gameState === 'playing' && player && (
        <div className="px-4 pb-2">
          <div className="glass rounded-xl p-2">
            <p className="text-xs text-slate-500 mb-2">Ваши карты ({player.hand.length})</p>
            <div className="flex gap-1 flex-wrap">
              {player.hand.map(card => (
                <div key={card.id} onClick={() => {
                  if (phase === 'attack') handlePlayerAttack(card);
                  else if (phase === 'defense') handlePlayerDefend(card);
                }}>
                  <DurakCardView
                    card={card}
                    selected={selectedCard?.id === card.id}
                    onClick={() => setSelectedCard(selectedCard?.id === card.id ? null : card)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Action buttons */}
      {gameState === 'playing' && (
        <div className="px-4 pb-3">
          <div className="flex gap-2">
            {phase === 'attack' && tableCards.length > 0 && (
              <button onClick={handleBeat}
                className="flex-1 py-3 rounded-xl gradient-primary text-white font-bold btn-press flex items-center justify-center gap-1">
                <Shield size={16} /> Бито
              </button>
            )}
            {phase === 'defense' && (
              <button onClick={handleTake}
                className="flex-1 py-3 rounded-xl bg-red-500 text-white font-bold btn-press flex items-center justify-center gap-1">
                <Swords size={16} /> Беру
              </button>
            )}
            {phase === 'attack' && tableCards.length === 0 && player?.hand.length === 0 && (
              <button onClick={handleBeat}
                className="flex-1 py-3 rounded-xl gradient-primary text-white font-bold btn-press flex items-center justify-center gap-1">
                <SkipForward size={16} /> Пропуск
              </button>
            )}
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="px-4 pb-3">
          <div className="glass rounded-xl p-4 text-center border border-amber-500/30 animate-bounce-in">
            <p className={`text-lg font-bold ${result.includes('победили') ? 'text-emerald-400' : 'text-red-400'}`}>{result}</p>
          </div>
        </div>
      )}

      {/* Start / Restart */}
      <div className="px-4 pb-6">
        {gameState === 'idle' && (
          <>
            <div className="glass rounded-xl p-3 mb-3">
              <label className="text-xs text-slate-400 block mb-2">Ставка</label>
              <input type="range" min={5} max={100} value={bet} onChange={(e) => setBet(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-full appearance-none accent-amber-500" />
              <p className="text-center text-sm text-amber-400 font-mono mt-2">{bet} IZP</p>
            </div>
            <button onClick={initGame}
              className="w-full py-4 rounded-2xl gradient-amber text-slate-900 font-bold text-lg btn-press shadow-lg shadow-amber-500/20">
              Начать игру
            </button>
          </>
        )}
        {gameState === 'ended' && (
          <button onClick={initGame}
            className="w-full py-4 rounded-2xl gradient-amber text-slate-900 font-bold text-lg btn-press flex items-center justify-center gap-2">
            <RotateCcw size={18} /> Играть снова
          </button>
        )}
      </div>
    </div>
  );
}
