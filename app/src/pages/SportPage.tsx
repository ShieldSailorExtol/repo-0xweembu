import { useState, useEffect } from 'react';
import { useGame } from '@/context/GameContext';
import { ArrowLeft, Trophy, Clock, Activity, Zap } from 'lucide-react';

interface Props {
  onBack: () => void;
}

interface Match {
  id: string;
  sport: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  homeOdds: number;
  drawOdds: number;
  awayOdds: number;
  status: 'live' | 'upcoming';
  time: string;
  minute?: number;
}

const MOCK_MATCHES: Match[] = [
  { id: '1', sport: 'Футбол', league: 'RPL', homeTeam: 'Зенит', awayTeam: 'Спартак', homeScore: 2, awayScore: 1, homeOdds: 1.65, drawOdds: 3.4, awayOdds: 4.2, status: 'live', time: 'LIVE', minute: 67 },
  { id: '2', sport: 'Футбол', league: 'APL', homeTeam: 'Арсенал', awayTeam: 'Челси', homeScore: 0, awayScore: 0, homeOdds: 1.9, drawOdds: 3.2, awayOdds: 3.8, status: 'live', time: 'LIVE', minute: 23 },
  { id: '3', sport: 'Хоккей', league: 'KHL', homeTeam: 'ЦСКА', awayTeam: 'СКА', homeScore: 3, awayScore: 2, homeOdds: 1.55, drawOdds: 4.0, awayOdds: 4.5, status: 'live', time: 'LIVE', minute: 45 },
  { id: '4', sport: 'Баскетбол', league: 'NBA', homeTeam: 'Лейкерс', awayTeam: 'Бостон', homeScore: 89, awayScore: 92, homeOdds: 1.75, drawOdds: 13.0, awayOdds: 2.1, status: 'live', time: 'LIVE', minute: 36 },
  { id: '5', sport: 'Футбол', league: 'UCL', homeTeam: 'Реал', awayTeam: 'Барса', homeScore: 0, awayScore: 0, homeOdds: 2.1, drawOdds: 3.0, awayOdds: 3.2, status: 'upcoming', time: '20:45' },
  { id: '6', sport: 'Теннис', league: 'ATP', homeTeam: 'Медведев', awayTeam: 'Рублев', homeScore: 0, awayScore: 0, homeOdds: 1.45, drawOdds: 0, awayOdds: 2.65, status: 'upcoming', time: '18:00' },
];

export function SportPage({ onBack }: Props) {
  const { state, dispatch } = useGame();
  const [matches, setMatches] = useState<Match[]>(MOCK_MATCHES);
  const [selectedMatch, setSelectedMatch] = useState<string | null>(null);
  const [bet, setBet] = useState(10);
  const [selectedOutcome, setSelectedOutcome] = useState<'home' | 'draw' | 'away' | null>(null);

  // Simulate live score updates
  useEffect(() => {
    const interval = setInterval(() => {
      setMatches(prev => prev.map(m => {
        if (m.status !== 'live') return m;
        if (Math.random() < 0.1) {
          const scoringTeam = Math.random() < 0.5 ? 'home' : 'away';
          return {
            ...m,
            homeScore: scoringTeam === 'home' ? m.homeScore + 1 : m.homeScore,
            awayScore: scoringTeam === 'away' ? m.awayScore + 1 : m.awayScore,
            minute: Math.min(90, (m.minute || 0) + 1),
          };
        }
        return { ...m, minute: Math.min(90, (m.minute || 0) + 1) };
      }));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleBet = (matchId: string, outcome: 'home' | 'draw' | 'away') => {
    if (state.currency.izp < bet) {
      dispatch({ type: 'SET_TOAST', payload: { message: 'Недостаточно IZP!', type: 'error' } });
      return;
    }

    const match = matches.find(m => m.id === matchId);
    if (!match) return;

    const odds = outcome === 'home' ? match.homeOdds : outcome === 'draw' ? match.drawOdds : match.awayOdds;
    dispatch({ type: 'REMOVE_CURRENCY', payload: { currency: 'izp', amount: bet } });

    // Simulate result
    setTimeout(() => {
      const won = Math.random() < (0.4 + 1 / odds * 0.3);
      const winAmount = won ? Math.round(bet * odds) : 0;

      if (won) {
        dispatch({ type: 'ADD_CURRENCY', payload: { currency: 'izp', amount: winAmount } });
        dispatch({ type: 'SET_TOAST', payload: { message: `Ставка выиграла! +${winAmount} IZP`, type: 'success' } });
      } else {
        dispatch({ type: 'SET_TOAST', payload: { message: 'Ставка проиграна', type: 'error' } });
      }

      dispatch({
        type: 'ADD_CASINO_HISTORY',
        payload: {
          id: `sport_${Date.now()}`,
          game: 'sport',
          bet,
          win: winAmount,
          multiplier: odds,
          timestamp: Date.now(),
        },
      });
    }, 1500);
  };

  const selectedMatchData = matches.find(m => m.id === selectedMatch);

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3">
        <button onClick={onBack} className="w-10 h-10 rounded-xl glass flex items-center justify-center btn-press">
          <ArrowLeft size={20} className="text-slate-300" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gradient-emerald flex items-center gap-2">
            <Activity size={20} /> Ставки
          </h1>
          <p className="text-[10px] text-slate-500">Спортивные ставки LIVE</p>
        </div>
        <div className="ml-auto glass rounded-xl px-3 py-1.5 flex items-center gap-1.5">
          <img src="/images/icon_izp.png" className="w-4 h-4 object-contain" alt="" />
          <span className="font-mono text-sm text-amber-400 font-bold">{state.currency.izp}</span>
        </div>
      </div>

      {/* Match detail */}
      {selectedMatchData && (
        <div className="px-4 pb-3">
          <div className="glass rounded-2xl p-4 border border-emerald-500/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                {selectedMatchData.status === 'live' && <Zap size={12} className="text-red-400 animate-pulse" />}
                <span className={`text-xs ${selectedMatchData.status === 'live' ? 'text-red-400' : 'text-slate-500'}`}>
                  {selectedMatchData.time} {selectedMatchData.minute ? `(${selectedMatchData.minute}')` : ''}
                </span>
              </div>
              <span className="text-xs text-slate-500">{selectedMatchData.league}</span>
            </div>

            <div className="flex items-center justify-between mb-3">
              <div className="text-center flex-1">
                <p className="text-sm font-bold text-slate-200">{selectedMatchData.homeTeam}</p>
                <p className="text-2xl font-bold text-amber-400 font-mono">{selectedMatchData.homeScore}</p>
              </div>
              <div className="text-center px-4">
                <p className="text-xs text-slate-500">vs</p>
                {selectedMatchData.status === 'live' && <div className="w-2 h-2 bg-red-400 rounded-full mx-auto mt-1 animate-pulse" />}
              </div>
              <div className="text-center flex-1">
                <p className="text-sm font-bold text-slate-200">{selectedMatchData.awayTeam}</p>
                <p className="text-2xl font-bold text-amber-400 font-mono">{selectedMatchData.awayScore}</p>
              </div>
            </div>

            {/* Bet controls */}
            <div className="mb-3">
              <input type="range" min={5} max={100} value={bet}
                onChange={(e) => setBet(Number(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-full appearance-none accent-emerald-500" />
              <p className="text-center text-sm text-amber-400 font-mono mt-1">{bet} IZP</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => handleBet(selectedMatchData.id, 'home')}
                className="py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm btn-press hover:bg-slate-700">
                <span className="block text-[10px] text-slate-500">{selectedMatchData.homeTeam}</span>
                <span className="text-emerald-400">{selectedMatchData.homeOdds}</span>
              </button>
              {selectedMatchData.drawOdds > 0 && (
                <button onClick={() => handleBet(selectedMatchData.id, 'draw')}
                  className="py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm btn-press hover:bg-slate-700">
                  <span className="block text-[10px] text-slate-500">Ничья</span>
                  <span className="text-emerald-400">{selectedMatchData.drawOdds}</span>
                </button>
              )}
              <button onClick={() => handleBet(selectedMatchData.id, 'away')}
                className="py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-sm btn-press hover:bg-slate-700">
                <span className="block text-[10px] text-slate-500">{selectedMatchData.awayTeam}</span>
                <span className="text-emerald-400">{selectedMatchData.awayOdds}</span>
              </button>
            </div>

            <button onClick={() => setSelectedMatch(null)}
              className="w-full mt-2 py-2 rounded-xl glass text-slate-400 text-xs btn-press">Закрыть</button>
          </div>
        </div>
      )}

      {/* Matches list */}
      <div className="px-4 pb-6 space-y-2">
        {matches.map(match => (
          <button key={match.id} onClick={() => setSelectedMatch(match.id)}
            className={`w-full glass rounded-xl p-3 text-left btn-press transition-all ${
              selectedMatch === match.id ? 'border border-emerald-500/40' : 'border border-white/5'
            }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                {match.status === 'live' && (
                  <>
                    <div className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse" />
                    <span className="text-[10px] text-red-400 font-bold">LIVE</span>
                  </>
                )}
                {match.status === 'upcoming' && <Clock size={10} className="text-slate-500" />}
                <span className="text-[10px] text-slate-500">{match.league}</span>
              </div>
              <span className="text-[10px] text-slate-500">{match.time}</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-sm text-slate-200">{match.homeTeam}</p>
                <p className="text-sm text-slate-200">{match.awayTeam}</p>
              </div>
              <div className="text-right">
                {match.status === 'live' ? (
                  <div className="font-mono text-lg text-amber-400 font-bold">
                    {match.homeScore} : {match.awayScore}
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">vs</span>
                )}
              </div>
            </div>

            {/* Odds preview */}
            <div className="flex gap-2 mt-2">
              <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-emerald-400">1: {match.homeOdds}</span>
              {match.drawOdds > 0 && <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-amber-400">X: {match.drawOdds}</span>}
              <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-emerald-400">2: {match.awayOdds}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
