import { useState, useCallback, useEffect } from 'react';
import { useMultiplayer, type Player } from '@/hooks/useMultiplayer';
import { ArrowLeft, Users, Plus, Trash2, Play, Check, X, Bot, Copy, Eye, Loader2, ChevronRight } from 'lucide-react';
import { CardPng, CardBackPng } from '@/components/PlayingCard';

interface Props {
  onBack: () => void;
  playerName?: string;
  playerBalance?: number;
}

interface Card { suit: string; rank: string; value: number }
type HandRank = 'high' | 'pair' | 'two-pair' | 'three' | 'straight' | 'flush' | 'full-house' | 'four' | 'straight-flush' | 'royal';

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const RANK_VALUES: Record<string, number> = { '2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9,'10':10,'J':11,'Q':12,'K':13,'A':14 };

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

function evaluateHand(cards: Card[]): { rank: HandRank; name: string; score: number } {
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const isFlush = SUITS.some(s => cards.filter(c => c.suit === s).length >= 5);
  const isStraight = (() => {
    const vals = [...new Set(sorted.map(c => c.value))].sort((a, b) => b - a);
    for (let i = 0; i <= vals.length - 5; i++) {
      if (vals[i] - vals[i+4] === 4) return true;
    }
    if (vals.includes(14) && vals.includes(5) && vals.includes(4) && vals.includes(3) && vals.includes(2)) return true;
    return false;
  })();
  const counts: Record<number, number> = {};
  for (const c of cards) counts[c.value] = (counts[c.value] || 0) + 1;
  const countValues = Object.values(counts).sort((a, b) => b - a);
  const scoreBase = (r: HandRank) => {
    const order = ['high','pair','two-pair','three','straight','flush','full-house','four','straight-flush','royal'];
    let base = order.indexOf(r) * 1000000;
    for (let i = 0; i < Math.min(5, sorted.length); i++) base += sorted[i].value * Math.pow(13, 4 - i);
    return base;
  };
  if (isFlush && isStraight) {
    if (sorted[0].value === 14 && sorted[1].value === 13) return { rank: 'royal', name: 'Флеш-Рояль!', score: scoreBase('royal') };
    return { rank: 'straight-flush', name: 'Стрит-Флеш', score: scoreBase('straight-flush') };
  }
  if (countValues[0] === 4) return { rank: 'four', name: 'Каре', score: scoreBase('four') };
  if (countValues[0] === 3 && countValues[1] >= 2) return { rank: 'full-house', name: 'Фулл-Хаус', score: scoreBase('full-house') };
  if (isFlush) return { rank: 'flush', name: 'Флеш', score: scoreBase('flush') };
  if (isStraight) return { rank: 'straight', name: 'Стрит', score: scoreBase('straight') };
  if (countValues[0] === 3) return { rank: 'three', name: 'Тройка', score: scoreBase('three') };
  if (countValues[0] === 2 && countValues[1] === 2) return { rank: 'two-pair', name: 'Две пары', score: scoreBase('two-pair') };
  if (countValues[0] === 2) return { rank: 'pair', name: 'Пара', score: scoreBase('pair') };
  return { rank: 'high', name: 'Старшая карта', score: scoreBase('high') };
}

interface MPGameState {
  stage: 'idle' | 'deal' | 'flop' | 'turn' | 'river' | 'showdown';
  players: Array<{
    id: string;
    name: string;
    hand: Card[];
    folded: boolean;
    bet: number;
    balance: number;
    isBot: boolean;
    handRank?: { rank: HandRank; name: string; score: number };
  }>;
  community: Card[];
  pot: number;
  deck: Card[];
  message: string;
  winners?: string[];
  currentPlayerId?: string | null;
}


export function PokerMultiplayer({ onBack, playerName = 'Игрок', playerBalance = 1000 }: Props) {
  const mp = useMultiplayer({ gameType: 'poker', playerName, playerBalance });
  const [view, setView] = useState<'menu' | 'create' | 'join' | 'lobby' | 'game'>('menu');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [selectedMax, setSelectedMax] = useState(4);
  const [botName, setBotName] = useState('Бот');

  const [localState, setLocalState] = useState<MPGameState>({
    stage: 'idle',
    players: [],
    community: [],
    pot: 0,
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
          folded: false,
          bet: 0,
          balance: p.balance || 1000,
          isBot: p.isBot,
        }));
        setLocalState((prev: MPGameState) => ({
          ...prev,
          players: initialPlayers,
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

  const broadcast = useCallback((state: MPGameState) => {
    if (mp.isHost) {
      setLocalState(state);
      mp.broadcastGameState(state);
    }
  }, [mp]);

  const isMyTurn = localState.currentPlayerId === mp.playerId;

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
    const newPlayers = localState.players.map((p: MPGameState['players'][number]) => ({
      ...p,
      hand: [deck.shift()!, deck.shift()!],
      folded: false,
      bet: 50,
      balance: p.balance - 50,
    }));
    broadcast({
      ...localState,
      stage: 'deal',
      players: newPlayers,
      pot: newPlayers.length * 50,
      deck,
      community: [],
      message: 'Карты разданы. Ход: ' + newPlayers[0].name,
      currentPlayerId: newPlayers[0].id,
      winners: undefined,
    });
  };

  const advanceStage = () => {
    if (!mp.isHost) return;
    let nextStage = localState.stage;
    const newCommunity = [...localState.community];
    const newDeck = [...localState.deck];
    let msg = '';

    if (nextStage === 'deal') { nextStage = 'flop'; newCommunity.push(newDeck.shift()!, newDeck.shift()!, newDeck.shift()!); msg = 'Флоп'; }
    else if (nextStage === 'flop') { nextStage = 'turn'; newCommunity.push(newDeck.shift()!); msg = 'Тёрн'; }
    else if (nextStage === 'turn') { nextStage = 'river'; newCommunity.push(newDeck.shift()!); msg = 'Ривер'; }
    else if (nextStage === 'river') { nextStage = 'showdown'; msg = 'Шоудаун!'; }

    const activePlayers = localState.players.filter((p: MPGameState['players'][number]) => !p.folded);
    if (nextStage === 'showdown') {
      const evaluated = localState.players.map((p: MPGameState['players'][number]) => ({
        ...p,
        handRank: !p.folded ? evaluateHand([...p.hand, ...localState.community]) : undefined,
      }));
      const active = evaluated.filter((p: MPGameState['players'][number]) => p.handRank);
      if (active.length === 0) {
        broadcast({ ...localState, stage: 'showdown', message: 'Все сдались.', currentPlayerId: null, community: newCommunity, deck: newDeck });
        return;
      }
      const maxScore = Math.max(...active.map((p: MPGameState['players'][number]) => p.handRank!.score));
      const winners = active.filter((p: MPGameState['players'][number]) => p.handRank!.score === maxScore);
      const winAmount = Math.floor(localState.pot / winners.length);
      const finalPlayers = evaluated.map((p: MPGameState['players'][number]) => {
        if (winners.some((w: MPGameState['players'][number]) => w.id === p.id)) {
          return { ...p, balance: p.balance + winAmount };
        }
        return p;
      });
      broadcast({
        ...localState,
        stage: 'showdown',
        players: finalPlayers,
        pot: 0,
        community: newCommunity,
        deck: newDeck,
        message: `Победитель: ${winners.map((w: MPGameState['players'][number]) => w.name).join(', ')} — ${winners[0].handRank!.name}`,
        currentPlayerId: null,
        winners: winners.map((w: MPGameState['players'][number]) => w.id),
      });
      return;
    }
    broadcast({
      ...localState,
      stage: nextStage,
      community: newCommunity,
      deck: newDeck,
      message: msg,
      currentPlayerId: activePlayers[0]?.id || null,
    });
  };

  const playerAction = (action: 'fold' | 'check' | 'raise') => {
    if (!isMyTurn && !mp.isHost) return;
    const currentIdx = localState.players.findIndex((p: MPGameState['players'][number]) => p.id === localState.currentPlayerId);
    const currentPlayer = localState.players[currentIdx];
    if (!currentPlayer) return;

    let newPlayers = [...localState.players];
    let newPot = localState.pot;
    let newMessage = '';

    if (action === 'fold') {
      newPlayers[currentIdx] = { ...currentPlayer, folded: true };
      newMessage = `${currentPlayer.name} сдался`;
    } else if (action === 'raise') {
      if (currentPlayer.balance < 50) {
        newMessage = `${currentPlayer.name} чек`;
      } else {
        newPlayers[currentIdx] = { ...currentPlayer, bet: currentPlayer.bet + 50, balance: currentPlayer.balance - 50 };
        newPot += 50;
        newMessage = `${currentPlayer.name} рейз +50`;
      }
    } else {
      newMessage = `${currentPlayer.name} чек`;
    }

    const activeIds = newPlayers.filter((p: MPGameState['players'][number]) => !p.folded).map((p: MPGameState['players'][number]) => p.id);
    const currentInActive = activeIds.indexOf(currentPlayer.id);
    const nextId = activeIds[(currentInActive + 1) % activeIds.length] || null;

    if (activeIds.length === 1) {
      const winner = newPlayers.find((p: MPGameState['players'][number]) => p.id === activeIds[0])!;
      const winAmount = newPot;
      newPlayers = newPlayers.map((p: MPGameState['players'][number]) => p.id === winner.id ? { ...p, balance: p.balance + winAmount } : p);
      broadcast({
        ...localState,
        players: newPlayers,
        pot: 0,
        stage: 'showdown',
        message: `${winner.name} забирает банк (${winAmount})`,
        currentPlayerId: null,
        winners: [winner.id],
      });
      return;
    }

    broadcast({
      ...localState,
      players: newPlayers,
      pot: newPot,
      message: newMessage + (nextId ? `. Ход: ${newPlayers.find((p: MPGameState['players'][number]) => p.id === nextId)?.name}` : ''),
      currentPlayerId: nextId,
    });
  };

  useEffect(() => {
    if (localState.currentPlayerId && mp.room) {
      const p = localState.players.find((pl: MPGameState['players'][number]) => pl.id === localState.currentPlayerId);
      if (p?.isBot) {
        const timer = setTimeout(() => {
          const botAction: 'fold' | 'check' | 'raise' = Math.random() < 0.1 ? 'fold' : Math.random() < 0.3 ? 'raise' : 'check';
          playerAction(botAction);
        }, 600);
        return () => clearTimeout(timer);
      }
    }
  }, [localState.currentPlayerId, localState.players, mp.room]);

  const resetGame = () => {
    if (!mp.isHost) return;
    broadcast({
      stage: 'idle',
      players: localState.players.map((p: MPGameState['players'][number]) => ({ ...p, hand: [], folded: false, bet: 0, handRank: undefined })),
      community: [],
      pot: 0,
      deck: [],
      message: 'Хост раздаёт карты',
      currentPlayerId: null,
      winners: undefined,
    });
  };

  // LOBBY VIEWS
  if (view === 'lobby' && mp.room) {
    const allReady = mp.room.players.filter((p: Player) => !p.isBot).every((p: Player) => p.ready);
    const enoughPlayers = mp.room.players.length >= 2;
    const canStart = mp.isHost && allReady && enoughPlayers;

    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Покер — Лобби</h1>
            <p className="text-[10px] text-slate-500">ID: {mp.room.id}</p>
          </div>
          <button onClick={() => navigator.clipboard?.writeText(mp.room.id)} className="ml-auto w-8 h-8 rounded-lg glass flex items-center justify-center btn-press" title="Копировать ID">
            <Copy size={14} className="text-slate-400" />
          </button>
        </div>

        <div className="glass rounded-2xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Users size={16} />
              <span>Игроки ({mp.room.players.length}/{mp.room.maxPlayers})</span>
            </div>
            {mp.isHost && mp.room.status === 'waiting' && (
              <div className="flex items-center gap-2">
                <input value={botName} onChange={(e: any) => setBotName(e.target.value)} placeholder="Имя бота" className="bg-slate-800/60 border border-white/10 rounded-lg px-2 py-1 text-xs text-white w-24" />
                <button onClick={handleAddBot} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs btn-press">
                  <Bot size={14} /> +
                </button>
              </div>
            )}
          </div>
          <div className="space-y-2">
            {mp.room.players.map((p: Player) => (
              <div key={p.id} className={`flex items-center gap-3 p-2 rounded-xl ${p.isBot ? 'bg-slate-800/40' : 'bg-slate-800/60'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {p.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-200 truncate">{p.name}</div>
                  <div className="text-[10px] text-slate-500">{p.isBot ? 'Бот' : p.connected ? 'Онлайн' : 'Отключён'}</div>
                </div>
                {p.id === mp.room!.hostId && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">Хост</span>}
                {!p.isBot && p.ready && <Check size={14} className="text-emerald-400" />}
                {mp.isHost && p.isBot && (
                  <button onClick={() => mp.removeBot(p.id)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                )}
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
            <button onClick={handleStart} disabled={!canStart} className={`flex-1 py-3 rounded-xl font-bold text-sm btn-press flex items-center justify-center gap-2 ${canStart ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-500 cursor-not-allowed'}`}>
              <Play size={16} /> Начать игру
            </button>
          )}
          <button onClick={() => { mp.leaveRoom(); setView('menu'); }} className="px-4 py-3 rounded-xl bg-red-500/20 text-red-400 text-sm font-bold btn-press">
            <X size={18} />
          </button>
        </div>
      </div>
    );
  }

  if (view === 'create') {
    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <h1 className="text-lg font-bold text-slate-100">Создать комнату</h1>
        </div>
        <div className="glass rounded-2xl p-4 mb-4">
          <label className="block text-xs text-slate-400 mb-2">Максимум игроков</label>
          <div className="flex gap-2">
            {[2, 3, 4, 5, 6].map((n) => (
              <button key={n} onClick={() => setSelectedMax(n)} className={`flex-1 py-2 rounded-lg text-sm font-bold ${selectedMax === n ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300'}`}>{n}</button>
            ))}
          </div>
        </div>
        <button onClick={handleCreate} className="w-full py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm btn-press">Создать</button>
      </div>
    );
  }

  if (view === 'join') {
    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press"><ArrowLeft size={20} className="text-slate-300" /></button>
          <h1 className="text-lg font-bold text-slate-100">Присоединиться</h1>
        </div>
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
    const isShowdown = localState.stage === 'showdown';

    return (
      <div className="flex flex-col min-h-full">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <button onClick={() => { mp.leaveRoom(); setView('menu'); }} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Покер Мультиплеер</h1>
            <p className="text-[10px] text-slate-500">{mp.isHost ? 'Вы хост' : 'Ожидание хоста'}</p>
          </div>
          <div className="ml-auto glass rounded-xl px-3 py-1.5 text-[10px] text-slate-400">
            <Users size={12} className="inline mr-1" />
            {mp.room.players.length}/{mp.room.maxPlayers}
          </div>
        </div>

        <div className="px-4 py-2 space-y-3 flex-1">
          <div className="glass rounded-xl p-3 text-center">
            <div className="text-xs text-slate-400">Банк: <span className="text-amber-400 font-bold">{localState.pot} IZP</span></div>
            <div className="text-[10px] text-slate-500 mt-1">{localState.message}</div>
            {localState.winners && (
              <div className="text-xs text-emerald-400 mt-1 font-bold">
                {localState.players.filter((p: MPGameState['players'][number]) => localState.winners?.includes(p.id)).map((p: MPGameState['players'][number]) => p.name).join(', ')} победил!
              </div>
            )}
          </div>

          <div className="glass rounded-xl p-4">
            <div className="text-[10px] text-slate-500 mb-2 text-center">Карты на столе</div>
            <div className="flex justify-center gap-1.5 flex-wrap">
              {localState.community.map((c: Card, i: number) => (
                <CardPng key={i} rank={c.rank} suit={c.suit} width={40} height={56} />
              ))}
              {Array.from({ length: 5 - localState.community.length }).map((_, i) => (
                <div key={`empty-${i}`} className="w-10 h-14 rounded-lg bg-slate-900/50 border border-white/5" />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {localState.players.map((p: MPGameState['players'][number]) => {
              const isMe = p.id === mp.playerId;
              const showHand = isShowdown || isMe || mp.isHost;
              return (
                <div key={p.id} className={`glass rounded-xl p-3 ${isMe ? 'border border-amber-500/30' : ''}`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>
                        {p.name[0]}
                      </div>
                      <span className="text-xs font-medium text-slate-200">{p.name} {isMe ? '(Вы)' : ''}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">{p.folded ? <span className="text-red-400">Фолд</span> : `${p.balance} IZP`}</div>
                  </div>
                  <div className="flex justify-center gap-1">
                    {showHand ? (
                      p.hand.map((c: Card, i: number) => (
                        <CardPng key={i} rank={c.rank} suit={c.suit} width={32} height={44} />
                      ))
                    ) : (
                      <><CardBackPng width={32} height={44} /><CardBackPng width={32} height={44} /></>
                    )}
                  </div>
                  {isShowdown && p.handRank && <div className="text-[10px] text-center mt-1 text-slate-400">{p.handRank.name}</div>}
                </div>
              );
            })}
          </div>

          {mp.isHost && (
            <div className="space-y-2">
              {localState.stage === 'idle' && (
                <button onClick={deal} className="w-full py-3.5 rounded-xl gradient-violet text-white font-bold text-sm btn-press">
                  <Play size={16} className="inline mr-1" /> Раздать
                </button>
              )}
              {['deal', 'flop', 'turn', 'river'].includes(localState.stage) && (
                <button onClick={advanceStage} className="w-full py-3 rounded-xl bg-amber-500 text-slate-900 font-bold text-sm btn-press">
                  <Eye size={16} className="inline mr-1" />
                  {localState.stage === 'deal' ? 'Флоп' : localState.stage === 'flop' ? 'Тёрн' : localState.stage === 'turn' ? 'Ривер' : 'Шоудаун'}
                </button>
              )}
              {isShowdown && (
                <button onClick={resetGame} className="w-full py-3 rounded-xl gradient-violet text-white font-bold text-sm btn-press">Новая игра</button>
              )}
            </div>
          )}

          {isMyTurn && !mp.isHost && localState.stage !== 'showdown' && localState.stage !== 'idle' && (
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => playerAction('fold')} className="py-3 rounded-xl bg-red-500/20 text-red-400 font-bold text-sm btn-press"><X size={14} className="inline mr-1" /> Фолд</button>
              <button onClick={() => playerAction('check')} className="py-3 rounded-xl bg-slate-700 text-slate-200 font-bold text-sm btn-press">Чек</button>
              <button onClick={() => playerAction('raise')} className="py-3 rounded-xl gradient-gold text-slate-900 font-bold text-sm btn-press"><ChevronRight size={14} className="inline mr-1" /> Рейз +50</button>
            </div>
          )}

          {!isMyTurn && !mp.isHost && localState.stage !== 'idle' && localState.stage !== 'showdown' && (
            <div className="text-center text-xs text-slate-500 py-2">
              <Loader2 size={14} className="inline animate-spin mr-1" />
              {localState.players.find((p: MPGameState['players'][number]) => p.id === localState.currentPlayerId)?.name}
            </div>
          )}
        </div>
      </div>
    );
  }

  // MENU
  return (
    <div className="flex flex-col min-h-full p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <h1 className="text-lg font-bold text-slate-100">Покер — Мультиплеер</h1>
      </div>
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
