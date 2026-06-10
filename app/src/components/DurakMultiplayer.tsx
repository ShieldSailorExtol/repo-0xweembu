import { useState, useCallback, useEffect } from 'react';
import { useMultiplayer, type Player } from '@/hooks/useMultiplayer';
import { ArrowLeft, Users, Plus, Trash2, Play, Check, X, Bot, Copy, Loader2 } from 'lucide-react';
import { CardPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
  playerName?: string;
  playerBalance?: number;
}

type Suit = '♠' | '♥' | '♦' | '♣';
type Rank = '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';
interface Card { suit: Suit; rank: Rank; value: number }

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const RANK_VALUE: Record<Rank, number> = { '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14 };

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ suit: s, rank: r, value: RANK_VALUE[r] });
    }
  }
  return shuffle(deck);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function suitColor(s: Suit) {
  return s === '♥' || s === '♦' ? 'text-red-400' : 'text-slate-200';
}

function canBeat(tableCard: Card, handCard: Card, trump: Suit): boolean {
  if (handCard.suit === tableCard.suit && handCard.value > tableCard.value) return true;
  if (handCard.suit === trump && tableCard.suit !== trump) return true;
  if (handCard.suit === trump && tableCard.suit === trump && handCard.value > tableCard.value) return true;
  return false;
}

interface DurakGameState {
  stage: 'idle' | 'playing' | 'finished';
  players: Array<{
    id: string;
    name: string;
    hand: Card[];
    balance: number;
    isBot: boolean;
    isActive: boolean;
  }>;
  deck: Card[];
  trump: Suit;
  table: { attack: Card; defense?: Card }[];
  attackerId: string | null;
  defenderId: string | null;
  message: string;
  durakId?: string | null;
  winnerId?: string | null;
}

export function DurakMultiplayer({ onBack, playerName = 'Игрок', playerBalance = 1000 }: Props) {
  const mp = useMultiplayer({ gameType: 'durak', playerName, playerBalance });
  const [view, setView] = useState<'menu' | 'create' | 'join' | 'lobby' | 'game'>('menu');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [selectedMax, setSelectedMax] = useState(4);
  const [botName, setBotName] = useState('Бот');

  const [localState, setLocalState] = useState<DurakGameState>({
    stage: 'idle',
    players: [],
    deck: [],
    trump: '♠',
    table: [],
    attackerId: null,
    defenderId: null,
    message: 'Хост раздаёт карты',
  });

  useEffect(() => {
    if (mp.room?.status === 'playing' && view !== 'game') {
      setView('game');
      if (mp.isHost) {
        const initialPlayers = mp.room.players.map((p: Player) => ({
          id: p.id,
          name: p.name,
          hand: [],
          balance: p.balance || 1000,
          isBot: p.isBot,
          isActive: true,
        }));
        setLocalState((prev: DurakGameState) => ({
          ...prev,
          players: initialPlayers,
          deck: [],
          trump: '♠',
          table: [],
          attackerId: null,
          defenderId: null,
          message: 'Хост раздаёт карты',
          stage: 'idle',
        }));
      }
    }
  }, [mp.room?.status, view, mp.isHost, mp.room?.players]);

  useEffect(() => {
    if (!mp.isHost && mp.gameState) {
      setLocalState(mp.gameState);
    }
  }, [mp.isHost, mp.gameState]);

  const broadcast = useCallback((state: DurakGameState) => {
    if (mp.isHost) {
      setLocalState(state);
      mp.broadcastGameState(state);
    }
  }, [mp]);

  const isMyTurn = localState.attackerId === mp.playerId || localState.defenderId === mp.playerId;
  const me = localState.players.find((p: DurakGameState['players'][number]) => p.id === mp.playerId);

  const handleCreate = useCallback(async () => {
    const res = await mp.createRoom(selectedMax);
    if (res.success && res.room) setView('lobby');
  }, [mp, selectedMax]);

  const handleJoin = useCallback(async () => {
    const id = roomIdInput.trim().toUpperCase();
    if (!id) return;
    const res = await mp.joinRoom(id);
    if (res.success && res.room) setView('lobby');
  }, [mp, roomIdInput]);

  const handleStart = useCallback(async () => {
    const res = await mp.startGame();
    if (res.success && mp.room) {
      setView('game');
    }
  }, [mp]);

  const handleAddBot = useCallback(async () => {
    await mp.addBot(botName || 'Бот');
    setBotName('Бот');
  }, [mp, botName]);

  const deal = () => {
    if (!mp.isHost) return;
    const deck = createDeck();
    const trump = deck[deck.length - 1].suit;
    const newPlayers = localState.players.map((p: DurakGameState['players'][number]) => ({
      ...p,
      hand: deck.splice(0, 6),
      isActive: true,
    }));
    const activeIds = newPlayers.filter((p: DurakGameState['players'][number]) => !p.isBot).map((p: DurakGameState['players'][number]) => p.id);
    const firstAttacker = activeIds[0] || newPlayers[0]?.id || null;
    const firstDefender = activeIds[1] || newPlayers[1]?.id || newPlayers[0]?.id || null;

    broadcast({
      ...localState,
      stage: 'playing',
      players: newPlayers,
      deck,
      trump,
      table: [],
      attackerId: firstAttacker,
      defenderId: firstDefender === firstAttacker ? null : firstDefender,
      message: `Козырь: ${trump}. Атакует ${newPlayers.find((p: DurakGameState['players'][number]) => p.id === firstAttacker)?.name}`,
      durakId: undefined,
      winnerId: undefined,
    });
  };

  const rotateAttacker = (players: DurakGameState['players'], currentAttackerId: string | null): string | null => {
    const active = players.filter((p: DurakGameState['players'][number]) => p.hand.length > 0);
    if (active.length === 0) return null;
    const idx = active.findIndex((p: DurakGameState['players'][number]) => p.id === currentAttackerId);
    return active[(idx + 1) % active.length]?.id || active[0]?.id || null;
  };

  const drawCards = (state: DurakGameState): DurakGameState => {
    const deck = [...state.deck];
    const players = state.players.map((p: DurakGameState['players'][number]) => {
      if (!p.isActive) return p;
      const needed = Math.max(0, 6 - p.hand.length);
      const drawn = deck.splice(0, needed);
      return { ...p, hand: [...p.hand, ...drawn] };
    });
    return { ...state, players, deck };
  };

  const checkEnd = (state: DurakGameState): DurakGameState => {
    const activePlayers = state.players.filter((p: DurakGameState['players'][number]) => p.hand.length > 0);
    if (activePlayers.length === 1 && state.deck.length === 0) {
      const durak = activePlayers[0];
      return { ...state, stage: 'finished', durakId: durak.id, message: `Дурак: ${durak.name}!` };
    }
    const winners = state.players.filter((p: DurakGameState['players'][number]) => p.hand.length === 0);
    if (winners.length > 0 && state.deck.length === 0 && activePlayers.length <= 1) {
      const w = winners[0];
      return { ...state, stage: 'finished', winnerId: w.id, message: `Победитель: ${w.name}!` };
    }
    return state;
  };

  const attack = (card: Card) => {
    if (!isMyTurn && !mp.isHost) return;
    if (localState.attackerId !== mp.playerId && !mp.isHost) return;

    const attackerIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.attackerId);
    const defenderIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.defenderId);
    if (attackerIdx < 0 || defenderIdx < 0) return;

    const attacker = localState.players[attackerIdx];
    const newAttackerHand = attacker.hand.filter((c: Card) => c !== card);
    const newTable = [...localState.table, { attack: card }];
    const newPlayers = localState.players.map((p: DurakGameState['players'][number], i: number) => i === attackerIdx ? { ...p, hand: newAttackerHand } : p);

    broadcast({
      ...localState,
      players: newPlayers,
      table: newTable,
      message: `${attacker.name} атакует ${card.rank}${card.suit}. ${localState.players[defenderIdx].name}, отбивайтесь!`,
    });
  };

  const defend = (card: Card) => {
    if (!isMyTurn && !mp.isHost) return;
    if (localState.defenderId !== mp.playerId && !mp.isHost) return;
    if (localState.table.length === 0) return;

    const lastAttack = localState.table[localState.table.length - 1];
    if (!canBeat(lastAttack.attack, card, localState.trump)) {
      return;
    }

    const defenderIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.defenderId);
    const defender = localState.players[defenderIdx];
    const newDefenderHand = defender.hand.filter((c: Card) => c !== card);
    const newPlayers = localState.players.map((p: DurakGameState['players'][number], i: number) => i === defenderIdx ? { ...p, hand: newDefenderHand } : p);

    // Round ends, discard table, rotate attacker
    const updatedState = drawCards({
      ...localState,
      players: newPlayers,
      table: [],
      attackerId: localState.defenderId,
      defenderId: rotateAttacker(newPlayers, localState.defenderId),
      message: `${defender.name} отбился. Новый раунд!`,
    });
    broadcast(checkEnd(updatedState));
  };

  const takeCards = () => {
    if (!isMyTurn && !mp.isHost) return;
    if (localState.defenderId !== mp.playerId && !mp.isHost) return;
    if (localState.table.length === 0) return;

    const defenderIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.defenderId);
    const taken = [...localState.table.map((t: any) => t.attack), ...localState.table.map((t: any) => t.defense).filter(Boolean)];
    const newPlayers = localState.players.map((p: DurakGameState['players'][number], i: number) =>
      i === defenderIdx ? { ...p, hand: [...p.hand, ...taken] } : p
    );

    const updatedState = drawCards({
      ...localState,
      players: newPlayers,
      table: [],
      attackerId: localState.attackerId,
      defenderId: rotateAttacker(newPlayers, localState.attackerId),
      message: `${localState.players[defenderIdx].name} взял карты.`,
    });
    broadcast(checkEnd(updatedState));
  };

  const botPlay = () => {
    if (!mp.isHost) return;
    const attackerIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.attackerId);
    const defenderIdx = localState.players.findIndex((p: DurakGameState['players'][number]) => p.id === localState.defenderId);
    if (attackerIdx < 0 || defenderIdx < 0) return;

    const attacker = localState.players[attackerIdx];
    const defender = localState.players[defenderIdx];

    if (attacker.isBot && attacker.hand.length > 0 && localState.table.length === 0) {
      // Bot attacks with lowest non-trump card
      const candidates = attacker.hand.filter((c: Card) => c.suit !== localState.trump).sort((a: Card, b: Card) => a.value - b.value);
      const card = candidates[0] || attacker.hand.sort((a: Card, b: Card) => a.value - b.value)[0];
      if (card) {
        setTimeout(() => attack(card), 600);
        return;
      }
    }

    if (defender.isBot && localState.table.length > 0) {
      const lastAttack = localState.table[localState.table.length - 1];
      const beaters = defender.hand.filter((c: Card) => canBeat(lastAttack.attack, c, localState.trump)).sort((a: Card, b: Card) => a.value - b.value);
      if (beaters.length > 0) {
        setTimeout(() => defend(beaters[0]), 800);
      } else {
        setTimeout(() => takeCards(), 800);
      }
    }
  };

  useEffect(() => {
    if (localState.stage === 'playing') {
      botPlay();
    }
  }, [localState.table.length, localState.attackerId, localState.defenderId, localState.stage]);

  const resetGame = () => {
    if (!mp.isHost) return;
    broadcast({
      stage: 'idle',
      players: localState.players.map((p: DurakGameState['players'][number]) => ({ ...p, hand: [], isActive: true })),
      deck: [],
      trump: '♠',
      table: [],
      attackerId: null,
      defenderId: null,
      message: 'Хост раздаёт карты',
    });
  };

  // LOBBY
  if (view === 'lobby' && mp.room) {
    const allReady = mp.room.players.filter((p: Player) => !p.isBot).every((p: Player) => p.ready);
    const enoughPlayers = mp.room.players.length >= 2;
    const canStart = mp.isHost && allReady && enoughPlayers;

    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <div><h1 className="text-lg font-bold text-slate-100">Дурак — Лобби</h1><p className="text-[10px] text-slate-500">ID: {mp.room.id}</p></div>
          <button onClick={() => navigator.clipboard?.writeText(mp.room.id)} className="ml-auto w-8 h-8 rounded-lg glass flex items-center justify-center btn-press" title="Копировать ID"><Copy size={14} className="text-slate-400" /></button>
        </div>
        <div className="glass rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm text-slate-300"><Users size={16} /><span>Игроки ({mp.room.players.length}/{mp.room.maxPlayers})</span></div>
            {mp.isHost && mp.room.status === 'waiting' && (
              <div className="flex items-center gap-2">
                <input value={botName} onChange={(e: any) => setBotName(e.target.value)} placeholder="Имя бота" className="bg-slate-800/60 border border-white/10 rounded-lg px-2 py-1 text-xs text-white w-24" />
                <button onClick={handleAddBot} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs btn-press"><Bot size={14} /> +</button>
              </div>
            )}
          </div>
          <div className="space-y-2">
            {mp.room.players.map((p: Player) => (
              <div key={p.id} className={`flex items-center gap-3 p-2 rounded-xl ${p.isBot ? 'bg-slate-800/40' : 'bg-slate-800/60'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>{p.name[0]}</div>
                <div className="flex-1 min-w-0"><div className="text-sm font-medium text-slate-200 truncate">{p.name}</div><div className="text-[10px] text-slate-500">{p.isBot ? 'Бот' : p.connected ? 'Онлайн' : 'Отключён'}</div></div>
                {p.id === mp.room!.hostId && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">Хост</span>}
                {!p.isBot && p.ready && <Check size={14} className="text-emerald-400" />}
                {mp.isHost && p.isBot && <button onClick={() => mp.removeBot(p.id)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></button>}
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 mt-auto">
          {!mp.isHost && mp.playerId && (
            <button onClick={mp.toggleReady} className={`flex-1 py-3 rounded-xl font-bold text-sm btn-press ${mp.room.players.find((p: Player) => p.id === mp.playerId)?.ready ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-200'}`}>
              {mp.room.players.find((p: Player) => p.id === mp.playerId)?.ready ? 'Готов ✓' : 'Готов?'}
            </button>
          )}
          {mp.isHost && (
            <button onClick={handleStart} disabled={!canStart} className={`flex-1 py-3 rounded-xl font-bold text-sm btn-press flex items-center justify-center gap-2 ${canStart ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}><Play size={16} /> Начать игру</button>
          )}
          <button onClick={() => { mp.leaveRoom(); setView('menu'); }} className="px-4 py-3 rounded-xl bg-red-500/20 text-red-400 text-sm font-bold btn-press"><X size={18} /></button>
        </div>
      </div>
    );
  }

  if (view === 'create') {
    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-6"><button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button><h1 className="text-lg font-bold text-slate-100">Создать комнату</h1></div>
        <div className="glass rounded-2xl p-4 mb-4">
          <label className="block text-xs text-slate-400 mb-2">Максимум игроков</label>
          <div className="flex gap-2">
            {[2, 3, 4, 5, 6].map((n) => <button key={n} onClick={() => setSelectedMax(n)} className={`flex-1 py-2 rounded-lg text-sm font-bold ${selectedMax === n ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>{n}</button>)}
          </div>
        </div>
        <button onClick={handleCreate} className="w-full py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm btn-press">Создать</button>
      </div>
    );
  }

  if (view === 'join') {
    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-6"><button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button><h1 className="text-lg font-bold text-slate-100">Присоединиться</h1></div>
        <div className="glass rounded-2xl p-4 mb-4">
          <label className="block text-xs text-slate-400 mb-2">ID комнаты</label>
          <input value={roomIdInput} onChange={(e: any) => setRoomIdInput(e.target.value.toUpperCase())} placeholder="ABC123" className="w-full bg-slate-800/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm uppercase tracking-widest" maxLength={6} />
        </div>
        <button onClick={handleJoin} className="w-full py-3 rounded-xl bg-amber-500 text-slate-900 font-bold text-sm btn-press">Войти</button>
        {mp.error && <p className="text-red-400 text-xs mt-3 text-center">{mp.error}</p>}
      </div>
    );
  }

  // GAME
  if (view === 'game' && mp.room) {
    const attacker = localState.players.find((p: DurakGameState['players'][number]) => p.id === localState.attackerId);
    const defender = localState.players.find((p: DurakGameState['players'][number]) => p.id === localState.defenderId);
    const isAttacker = mp.playerId === localState.attackerId;
    const isDefender = mp.playerId === localState.defenderId;

    return (
      <div className="flex flex-col min-h-full">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <button onClick={() => { mp.leaveRoom(); setView('menu'); }} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <div><h1 className="text-lg font-bold text-slate-100">Дурак Мультиплеер</h1><p className="text-[10px] text-slate-500">{mp.isHost ? 'Вы хост' : 'Ожидание хоста'}</p></div>
          <div className="ml-auto glass rounded-xl px-3 py-1.5 text-[10px] text-slate-400"><Users size={12} className="inline mr-1" />{mp.room.players.length}/{mp.room.maxPlayers}</div>
        </div>

        <div className="px-4 py-2 space-y-3 flex-1">
          {/* Info */}
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-xs text-slate-400">Козырь: <span className={`font-bold ${suitColor(localState.trump)}`}>{localState.trump}</span> | Колода: {localState.deck.length}</div>
            <div className="text-[10px] text-slate-500 mt-1">{localState.message}</div>
            {localState.stage === 'finished' && (
              <div className="text-xs text-emerald-400 mt-1 font-bold">
                {localState.winnerId ? `Победитель: ${localState.players.find((p: DurakGameState['players'][number]) => p.id === localState.winnerId)?.name}` : `Дурак: ${localState.players.find((p: DurakGameState['players'][number]) => p.id === localState.durakId)?.name}`}
              </div>
            )}
          </div>

          {/* Players */}
          <div className="space-y-1">
            {localState.players.map((p: DurakGameState['players'][number]) => (
              <div key={p.id} className={`flex items-center justify-between px-3 py-2 rounded-lg ${p.id === mp.playerId ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-slate-800/40'}`}>
                <div className="flex items-center gap-2">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>{p.name[0]}</div>
                  <span className="text-xs text-slate-200">{p.name} {p.id === mp.playerId ? '(Вы)' : ''}</span>
                  {p.id === localState.attackerId && <span className="text-[10px] bg-red-500/20 text-red-400 px-1 rounded">Атакует</span>}
                  {p.id === localState.defenderId && <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1 rounded">Отбивается</span>}
                </div>
                <span className="text-xs text-slate-400">{p.hand.length} карт</span>
              </div>
            ))}
          </div>

          {/* Table */}
          <div className="glass rounded-xl p-4 min-h-[120px]">
            <div className="text-[10px] text-slate-500 mb-2 text-center">Стол</div>
            <div className="flex flex-wrap gap-3 justify-center">
              {localState.table.length === 0 && <span className="text-xs text-slate-500">Стол пуст</span>}
              {localState.table.map((t: any, i: number) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <CardPng rank={t.attack.rank} suit={t.attack.suit} width={40} height={56} />
                  {t.defense ? (
                    <CardPng rank={t.defense.rank} suit={t.defense.suit} width={40} height={56} />
                  ) : (
                    <span className="text-[10px] text-amber-400">не отбито</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* My hand */}
          {me && (
            <div className="glass rounded-xl p-3">
              <div className="text-[10px] text-slate-500 mb-2 text-center uppercase tracking-wide">Ваша рука ({me.hand.length})</div>
              <div className="flex flex-wrap gap-2 justify-center">
                {me.hand.map((card: Card, idx: number) => (
                  <button
                    key={`${card.rank}${card.suit}-${idx}`}
                    onClick={() => {
                      if (localState.stage !== 'playing') return;
                      if (isAttacker && localState.table.length === 0) attack(card);
                      else if (isDefender && localState.table.length > 0) defend(card);
                    }}
                    disabled={localState.stage !== 'playing' || (!isAttacker && !isDefender) || (isAttacker && localState.table.length > 0) || (isDefender && localState.table.length === 0)}
                    className={`relative rounded-lg transition-transform ${
                      ((isAttacker && localState.table.length === 0) || (isDefender && localState.table.length > 0)) ? 'ring-2 ring-violet-500 hover:scale-105' : 'opacity-60'
                    }`}
                  >
                    <CardPng rank={card.rank} suit={card.suit} width={48} height={64} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Controls */}
          {mp.isHost && localState.stage === 'idle' && (
            <button onClick={deal} className="w-full py-3.5 rounded-xl gradient-violet text-white font-bold text-sm btn-press"><Play size={16} className="inline mr-1" /> Раздать</button>
          )}

          {isDefender && localState.table.length > 0 && localState.stage === 'playing' && (
            <button onClick={takeCards} className="w-full py-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold btn-press">Беру карты</button>
          )}

          {localState.stage === 'finished' && mp.isHost && (
            <button onClick={resetGame} className="w-full py-3 rounded-xl gradient-violet text-white font-bold text-sm btn-press">Новая игра</button>
          )}

          {!isMyTurn && localState.stage === 'playing' && (
            <div className="text-center text-xs text-slate-500 py-2">
              <Loader2 size={14} className="inline animate-spin mr-1" />
              {attacker?.name} атакует {defender?.name}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full p-4">
      <div className="flex items-center gap-3 mb-6"><button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button><h1 className="text-lg font-bold text-slate-100">Дурак — Мультиплеер</h1></div>
      <div className="space-y-3 flex-1">
        <button onClick={() => setView('create')} className="w-full glass rounded-2xl p-4 flex items-center gap-3 btn-press text-left">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center"><Plus size={20} className="text-emerald-400" /></div>
          <div><div className="text-sm font-bold text-slate-200">Создать комнату</div><div className="text-[10px] text-slate-500">Начни новую игру и пригласи друзей</div></div>
        </button>
        <button onClick={() => setView('join')} className="w-full glass rounded-2xl p-4 flex items-center gap-3 btn-press text-left">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center"><Users size={20} className="text-amber-400" /></div>
          <div><div className="text-sm font-bold text-slate-200">Присоединиться</div><div className="text-[10px] text-slate-500">Введи ID комнаты друга</div></div>
        </button>
      </div>
      {!mp.connected && <p className="text-red-400 text-xs mt-4 text-center">Нет подключения к серверу</p>}
    </div>
  );
}
