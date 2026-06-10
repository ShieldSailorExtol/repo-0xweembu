import { useState, useCallback } from 'react';
import { useMultiplayer, type Room, type Player } from '@/hooks/useMultiplayer';
import { ArrowLeft, Users, Plus, Trash2, Play, Check, X, Bot, Copy } from 'lucide-react';

interface Props {
  gameType: 'poker' | 'blackjack' | 'durak';
  gameTitle: string;
  minPlayers?: number;
  maxPlayers?: number;
  playerName: string;
  playerAvatar?: string;
  playerBalance?: number;
  onBack: () => void;
  onStartGame: (room: Room, playerId: string, isHost: boolean) => void;
}

export function MultiplayerLobby({
  gameType,
  gameTitle,
  minPlayers = 2,
  maxPlayers = 6,
  playerName,
  playerAvatar,
  playerBalance,
  onBack,
  onStartGame,
}: Props) {
  const mp = useMultiplayer({ gameType, playerName, playerAvatar, playerBalance });
  const [view, setView] = useState<'menu' | 'create' | 'join' | 'lobby'>('menu');
  const [roomIdInput, setRoomIdInput] = useState('');
  const [selectedMax, setSelectedMax] = useState(maxPlayers);
  const [botName, setBotName] = useState('Бот');

  const handleCreate = useCallback(async () => {
    const res = await mp.createRoom(selectedMax);
    if (res.success && res.room) {
      setView('lobby');
    }
  }, [mp, selectedMax]);

  const handleJoin = useCallback(async () => {
    const id = roomIdInput.trim().toUpperCase();
    if (!id) return;
    const res = await mp.joinRoom(id);
    if (res.success && res.room) {
      setView('lobby');
    }
  }, [mp, roomIdInput]);

  const handleStart = useCallback(async () => {
    const res = await mp.startGame();
    if (res.success && mp.room && mp.playerId) {
      onStartGame(mp.room, mp.playerId, mp.isHost);
    }
  }, [mp, onStartGame]);

  const handleAddBot = useCallback(async () => {
    await mp.addBot(botName || 'Бот');
    setBotName('Бот');
  }, [mp, botName]);

  if (view === 'lobby' && mp.room) {
    const allReady = mp.room.players.filter((p: Player) => !p.isBot).every((p: Player) => p.ready);
    const enoughPlayers = mp.room.players.length >= minPlayers;
    const canStart = mp.isHost && allReady && enoughPlayers;

    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-100">{gameTitle} — Лобби</h1>
            <p className="text-[10px] text-slate-500">ID: {mp.room.id}</p>
          </div>
          <button
            onClick={() => navigator.clipboard?.writeText(mp.room!.id)}
            className="ml-auto w-8 h-8 rounded-lg glass flex items-center justify-center btn-press"
            title="Копировать ID"
          >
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
                <input
                  value={botName}
                  onChange={(e: any) => setBotName(e.target.value)}
                  placeholder="Имя бота"
                  className="bg-slate-800/60 border border-white/10 rounded-lg px-2 py-1 text-xs text-white w-24"
                />
                <button onClick={handleAddBot} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs btn-press">
                  <Bot size={14} /> +
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {mp.room.players.map((p) => (
              <div key={p.id} className={`flex items-center gap-3 p-2 rounded-xl ${p.isBot ? 'bg-slate-800/40' : 'bg-slate-800/60'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${p.isBot ? 'bg-purple-500/20 text-purple-400' : 'bg-amber-500/20 text-amber-400'}`}>
                  {p.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-200 truncate">{p.name}</div>
                  <div className="text-[10px] text-slate-500">{p.isBot ? 'Бот' : p.connected ? 'Онлайн' : 'Отключён'}</div>
                </div>
                {p.id === mp.room!.hostId && (
                  <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">Хост</span>
                )}
                {!p.isBot && p.ready && (
                  <Check size={14} className="text-emerald-400" />
                )}
                {mp.isHost && p.isBot && (
                  <button onClick={() => mp.removeBot(p.id)} className="text-red-400 hover:text-red-300">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 mt-auto">
          {!mp.isHost && mp.playerId && (
            <button
              onClick={mp.toggleReady}
              className={`flex-1 py-3 rounded-xl font-bold text-sm btn-press ${
                mp.room.players.find((p: Player) => p.id === mp.playerId)?.ready
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {mp.room.players.find((p: Player) => p.id === mp.playerId)?.ready ? 'Готов ✓' : 'Готов? '}
            </button>
          )}
          {mp.isHost && (
            <button
              onClick={handleStart}
              disabled={!canStart}
              className={`flex-1 py-3 rounded-xl font-bold text-sm btn-press flex items-center justify-center gap-2 ${
                canStart ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Play size={16} /> Начать игру
            </button>
          )}
          <button
            onClick={() => { mp.leaveRoom(); setView('menu'); }}
            className="px-4 py-3 rounded-xl bg-red-500/20 text-red-400 text-sm font-bold btn-press"
          >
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
          <button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-lg font-bold text-slate-100">Создать комнату</h1>
        </div>
        <div className="glass rounded-2xl p-4 mb-4">
          <label className="block text-xs text-slate-400 mb-2">Максимум игроков</label>
          <div className="flex gap-2">
            {[2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                onClick={() => setSelectedMax(n)}
                className={`flex-1 py-2 rounded-lg text-sm font-bold ${
                  selectedMax === n ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <button onClick={handleCreate} className="w-full py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm btn-press">
          Создать
        </button>
      </div>
    );
  }

  if (view === 'join') {
    return (
      <div className="flex flex-col min-h-full p-4">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => setView('menu')} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
            <ArrowLeft size={20} className="text-slate-300" />
          </button>
          <h1 className="text-lg font-bold text-slate-100">Присоединиться</h1>
        </div>
        <div className="glass rounded-2xl p-4 mb-4">
          <label className="block text-xs text-slate-400 mb-2">ID комнаты</label>
          <input
            value={roomIdInput}
            onChange={(e: any) => setRoomIdInput(e.target.value.toUpperCase())}
            placeholder="ABC123"
            className="w-full bg-slate-800/60 border border-white/10 rounded-xl px-4 py-3 text-white text-sm uppercase tracking-widest"
            maxLength={6}
          />
        </div>
        <button onClick={handleJoin} className="w-full py-3 rounded-xl bg-amber-500 text-slate-900 font-bold text-sm btn-press">
          Войти
        </button>
        {mp.error && <p className="text-red-400 text-xs mt-3 text-center">{mp.error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full p-4">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <h1 className="text-lg font-bold text-slate-100">{gameTitle} — Мультиплеер</h1>
      </div>

      <div className="space-y-3 flex-1">
        <button
          onClick={() => setView('create')}
          className="w-full glass rounded-2xl p-4 flex items-center gap-3 btn-press text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
            <Plus size={20} className="text-emerald-400" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-200">Создать комнату</div>
            <div className="text-[10px] text-slate-500">Начни новую игру и пригласи друзей</div>
          </div>
        </button>

        <button
          onClick={() => setView('join')}
          className="w-full glass rounded-2xl p-4 flex items-center gap-3 btn-press text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
            <Users size={20} className="text-amber-400" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-200">Присоединиться</div>
            <div className="text-[10px] text-slate-500">Введи ID комнаты друга</div>
          </div>
        </button>
      </div>

      {!mp.connected && (
        <p className="text-red-400 text-xs mt-4 text-center">Нет подключения к серверу</p>
      )}
    </div>
  );
}
