import { useState, useCallback, useEffect } from 'react';
import { useMultiplayer, type Player } from '@/hooks/useMultiplayer';
import { ArrowLeft, Users, Plus, Trash2, Play, Check, X, Bot, Copy, Loader2 } from 'lucide-react';
import { CardPng, CardBackPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
  playerName?: string;
  playerBalance?: number;
}

interface Card { suit: string; rank: string; value: number }

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const RANK_VALUES: Record<string, number> = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,'J':10,'Q':10,'K':10,'A':11 };

function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const s of SUITS) {
    for (const r of RANKS) {
      deck.push({ suit: s, rank: r, value: RANK_VALUES[r] });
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

function handValue(hand: Card[]): number {
  let val = hand.reduce((s, c) => s + c.value, 0);
  let aces = hand.filter(c => c.rank === 'A').length;
  while (val > 21 && aces > 0) { val -= 10; aces--; }
  return val;
}

interface BJGameState {
  stage: 'idle' | 'playing' | 'dealer' | 'done';
  players: Array<{
    id: string;
    name: string;
    hand: Card[];
    bet: number;
    balance: number;
    isBot: boolean;
    status: 'playing' | 'stood' | 'bust' | 'blackjack' | 'done';
    result?: 'win' | 'lose' | 'tie' | 'blackjack';
    winAmount?: number;
  }>;
  dealerHand: Card[];
  deck: Card[];
  message: string;
  currentPlayerId?: string | null;
}


export function BlackjackMultiplayer({ onBack, playerName = 'Игрок', playerBalance = 1000 }: Props) {
  const mp = useMultiplayer({ gameType: 'blackjack', playerName, playerBalance });
  const [view, setView] = useState<'menu' | 'create' | 'join' | 'lobby' | 'game'>('menu');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [selectedMax, setSelectedMax] = useState(4);
  const [botName, setBotName] = useState('Бот');

  const [localState, setLocalState] = useState<BJGameState>({
    stage: 'idle',
    players: [],
    dealerHand: [],
    deck: [],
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
          bet: 50,
          balance: (p.balance || 1000) - 50,
          isBot: p.isBot,
          status: 'playing' as const,
        }));
        setLocalState((prev: BJGameState) => ({
          ...prev,
          players: initialPlayers,
          dealerHand: [],
          message: 'Хост раздаёт карты',
        }));
      }
    }
  }, [mp.room?.status, view, mp.isHost, mp.room?.players]);

  useEffect(() => {
    if (!mp.isHost && mp.gameState) {
      setLocalState(mp.gameState);
    }
  }, [mp.isHost, mp.gameState]);

  const broadcast = useCallback((state: BJGameState) => {
    if (mp.isHost) {
      setLocalState(state);
      mp.broadcastGameState(state);
    }
  }, [mp]);

  const isMyTurn = localState.currentPlayerId === mp.playerId;
  const myPlayer = localState.players.find((p: BJGameState['players'][number]) => p.id === mp.playerId);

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
    const newPlayers = localState.players.map((p: BJGameState['players'][number]) => {
      const hand = [deck.shift()!, deck.shift()!];
      const hv = handValue(hand);
      return {
        ...p,
        hand,
        status: (hv === 21 ? 'blackjack' : 'playing') as any,
        bet: 50,
        balance: p.balance - 50,
      };
    });
    const dealer = [deck.shift()!, deck.shift()!];
    const activePlayers = newPlayers.filter((p: BJGameState['players'][number]) => p.status !== 'blackjack');
    const firstPlayer = activePlayers[0];

    broadcast({
      ...localState,
      stage: 'playing',
      players: newPlayers,
      dealerHand: dealer,
      deck,
      message: firstPlayer ? `Ход: ${firstPlayer.name}` : 'Все блэкджеки! Хост открывает дилера',
      currentPlayerId: firstPlayer?.id || null,
    });
  };

  const advanceToNextPlayer = (players: BJGameState['players']) => {
    const activeIdx = players.findIndex((p: BJGameState['players'][number]) => p.status === 'playing');
    if (activeIdx >= 0) {
      return players[activeIdx].id;
    }
    return null;
  };

  const hit = () => {
    if (!isMyTurn && !mp.isHost) return;
    const currentIdx = localState.players.findIndex((p: BJGameState['players'][number]) => p.id === localState.currentPlayerId);
    const currentPlayer = localState.players[currentIdx];
    if (!currentPlayer) return;

    const newDeck = [...localState.deck];
    const newCard = newDeck.shift()!;
    const newHand = [...currentPlayer.hand, newCard];
    const val = handValue(newHand);
    let newStatus: BJGameState['players'][number]['status'] = 'playing';
    let msg = `${currentPlayer.name}: ${val}`;
    let nextId = localState.currentPlayerId;

    if (val > 21) {
      newStatus = 'bust';
      msg = `${currentPlayer.name}: перебор (${val})`;
      nextId = advanceToNextPlayer(localState.players.map((p: BJGameState['players'][number], i: number) => i === currentIdx ? { ...p, hand: newHand, status: newStatus } : p));
    } else if (val === 21) {
      newStatus = 'stood';
      msg = `${currentPlayer.name}: 21!`;
      nextId = advanceToNextPlayer(localState.players.map((p: BJGameState['players'][number], i: number) => i === currentIdx ? { ...p, hand: newHand, status: newStatus } : p));
    }

    const newPlayers = localState.players.map((p: BJGameState['players'][number], i: number) =>
      i === currentIdx ? { ...p, hand: newHand, status: newStatus } : p
    );

    broadcast({
      ...localState,
      players: newPlayers,
      deck: newDeck,
      message: msg + (nextId ? `. Ход: ${newPlayers.find((p: BJGameState['players'][number]) => p.id === nextId)?.name}` : ''),
      currentPlayerId: nextId,
    });

    if (!nextId && mp.isHost) {
      setTimeout(() => dealerPlay(newPlayers, newDeck), 800);
    }
  };

  const stand = () => {
    if (!isMyTurn && !mp.isHost) return;
    const currentIdx = localState.players.findIndex((p: BJGameState['players'][number]) => p.id === localState.currentPlayerId);
    const currentPlayer = localState.players[currentIdx];
    if (!currentPlayer) return;

    const newPlayers = localState.players.map((p: BJGameState['players'][number], i: number) =>
      i === currentIdx ? { ...p, status: 'stood' as const } : p
    );
    const nextId = advanceToNextPlayer(newPlayers);

    broadcast({
      ...localState,
      players: newPlayers,
      message: `${currentPlayer.name} хватит` + (nextId ? `. Ход: ${newPlayers.find((p: BJGameState['players'][number]) => p.id === nextId)?.name}` : ''),
      currentPlayerId: nextId,
    });

    if (!nextId && mp.isHost) {
      setTimeout(() => dealerPlay(newPlayers, localState.deck), 800);
    }
  };

  const dealerPlay = (players: BJGameState['players'], deck: Card[]) => {
    if (!mp.isHost) return;
    const dHand = [...localState.dealerHand];
    const newDeck = [...deck];
    while (handValue(dHand) < 17) {
      dHand.push(newDeck.shift()!);
    }
    const dVal = handValue(dHand);

    const finalPlayers = players.map((p: BJGameState['players'][number]) => {
      const pVal = handValue(p.hand);
      let result: BJGameState['players'][number]['result'] = 'lose';
      let winAmount = 0;

      if (p.status === 'blackjack') {
        result = 'blackjack';
        winAmount = Math.floor(p.bet * 2.5);
      } else if (p.status === 'bust') {
        result = 'lose';
      } else if (dVal > 21) {
        result = 'win';
        winAmount = p.bet * 2;
      } else if (pVal > dVal) {
        result = 'win';
        winAmount = p.bet * 2;
      } else if (pVal === dVal) {
        result = 'tie';
        winAmount = p.bet;
      }

      return { ...p, result, winAmount, balance: p.balance + winAmount, status: 'done' as const };
    });

    broadcast({
      ...localState,
      stage: 'done',
      players: finalPlayers,
      dealerHand: dHand,
      deck: newDeck,
      message: `Дилер: ${dVal}. Раунд завершён`,
      currentPlayerId: null,
    });
  };

  useEffect(() => {
    if (localState.currentPlayerId && mp.room) {
      const p = localState.players.find((pl: BJGameState['players'][number]) => pl.id === localState.currentPlayerId);
      if (p?.isBot && localState.stage === 'playing') {
        const timer = setTimeout(() => {
          const val = handValue(p.hand);
          if (val < 16) hit();
          else stand();
        }, 800);
        return () => clearTimeout(timer);
      }
    }
  }, [localState.currentPlayerId, localState.players, localState.stage, mp.room]);

  const resetGame = () => {
    if (!mp.isHost) return;
    broadcast({
      stage: 'idle',
      players: localState.players.map((p: BJGameState['players'][number]) => ({ ...p, hand: [], bet: 0, status: 'playing', result: undefined, winAmount: undefined })),
      dealerHand: [],
      deck: [],
      message: 'Хост раздаёт карты',
      currentPlayerId: null,
    });
  };

  // LOBBY VIEWS
  if (view === 'lobby' && mp.room) {
    const allReady = mp.room.players.filter((p: Player) => !p.isBot).every((p: Player) => p.ready);
    const enoughPlayers = mp.room.players.length >= 1;
    const canStart = mp.isHost && allReady && enoughPlayers;

    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <div><h1 className="text-lg font-bold text-slate-100">Блэкджек — Лобби</h1><p className="text-[10px] text-slate-500">ID: {mp.room.id}</p></div>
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

  if (view === 'game' && mp.room) {
    const dealerVal = localState.stage === 'done' || localState.stage === 'dealer' ? handValue(localState.dealerHand) : (localState.dealerHand[0] ? localState.dealerHand[0].value : 0);

    return (
      <div className="flex flex-col min-h-full">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <button onClick={() => { mp.leaveRoom(); setView('menu'); }} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <div><h1 className="text-lg font-bold text-slate-100">Блэкджек Мультиплеер</h1><p className="text-[10px] text-slate-500">{mp.isHost ? 'Вы хост' : 'Ожидание хоста'}</p></div>
          <div className="ml-auto glass rounded-xl px-3 py-1.5 text-[10px] text-slate-400"><Users size={12} className="inline mr-1" />{mp.room.players.length}/{mp.room.maxPlayers}</div>
        </div>

        <div className="px-4 py-2 space-y-3 flex-1">
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-xs text-slate-400">Дилер: <span className="text-amber-400 font-bold">{localState.stage === 'done' || localState.stage === 'dealer' ? dealerVal : '?'}</span></div>
            <div className="text-[10px] text-slate-500 mt-1">{localState.message}</div>
          </div>

          <div className="glass rounded-xl p-4">
            <div className="text-[10px] text-slate-500 mb-2 text-center">Карты дилера</div>
            <div className="flex justify-center gap-1.5 flex-wrap">
              {localState.dealerHand.map((c: Card, i: number) => (
                <CardPng key={i} rank={c.rank} suit={c.suit} width={40} height={56} />
              ))}
              {localState.stage === 'playing' && localState.dealerHand.length > 0 && (
                <CardBackPng width={40} height={56} />
              )}
            </div>
          </div>

          <div className="space-y-2">
            {localState.players.map((p: BJGameState['players'][number]) => {
              const isMe = p.id === mp.playerId;
              const val = handValue(p.hand);
              return (
                <div key={p.id} className={`glass rounded-xl p-3 ${isMe ? 'border border-amber-500/30' : ''}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>{p.name[0]}</div>
                      <span className="text-xs font-medium text-slate-200">{p.name} {isMe ? '(Вы)' : ''}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {p.status === 'bust' ? <span className="text-red-400">Перебор</span> : p.status === 'stood' ? <span className="text-blue-400">Хватит</span> : p.status === 'blackjack' ? <span className="text-emerald-400">Блэкджек!</span> : p.status === 'done' ? <span className={p.result === 'win' || p.result === 'blackjack' ? 'text-emerald-400' : p.result === 'tie' ? 'text-slate-400' : 'text-red-400'}>{p.result === 'win' || p.result === 'blackjack' ? `+${p.winAmount}` : p.result === 'tie' ? 'Возврат' : 'Проигрыш'}</span> : `${p.balance} IZP`}
                    </div>
                  </div>
                  <div className="flex justify-center gap-1">
                    {p.hand.map((c: Card, i: number) => (
                      <CardPng key={i} rank={c.rank} suit={c.suit} width={32} height={44} />
                    ))}
                  </div>
                  <div className="text-[10px] text-center mt-1 text-slate-400">{val}</div>
                </div>
              );
            })}
          </div>

          {mp.isHost && (
            <div className="space-y-2">
              {localState.stage === 'idle' && (
                <button onClick={deal} className="w-full py-3.5 rounded-xl gradient-violet text-white font-bold text-sm btn-press"><Play size={16} className="inline mr-1" /> Раздать</button>
              )}
              {localState.stage === 'done' && (
                <button onClick={resetGame} className="w-full py-3 rounded-xl gradient-violet text-white font-bold text-sm btn-press">Новая игра</button>
              )}
            </div>
          )}

          {isMyTurn && !mp.isHost && localState.stage === 'playing' && (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={hit} className="py-3 rounded-xl bg-blue-500/20 text-blue-400 font-bold text-sm btn-press">Ещё</button>
              <button onClick={stand} className="py-3 rounded-xl gradient-gold text-slate-900 font-bold text-sm btn-press">Хватит</button>
            </div>
          )}

          {!isMyTurn && !mp.isHost && localState.stage === 'playing' && myPlayer?.status === 'playing' && (
            <div className="text-center text-xs text-slate-500 py-2"><Loader2 size={14} className="inline animate-spin mr-1" /> Ожидание хода...</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full p-4">
      <div className="flex items-center gap-3 mb-6"><button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button><h1 className="text-lg font-bold text-slate-100">Блэкджек — Мультиплеер</h1></div>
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
