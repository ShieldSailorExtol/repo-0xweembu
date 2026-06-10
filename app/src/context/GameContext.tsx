import React, { createContext, useContext, useReducer, useEffect, useState } from 'react';

interface GameState {
  clickCount: number;
  currency: {
    iz: number;
    stars: number;
    izp: number;
  };
  activeTab: string;
  history: GameHistory[];
  casinoHistory: CasinoHistory[];
  toast: Toast | null;
  lastSave: number;
  isOnline: boolean;
  gameMode: 'easy' | 'normal' | 'hard';
  pokerHands: number;
  blackjackHands: number;
  referralCount: number;
  referralBonus: number;
  tutorialComplete: boolean;
  skins: { id: string; name: string; color: string; price: number; owned: boolean; active: boolean; bonus: string }[];
  isAdmin: boolean;
  stats: {
    level: number;
    experience: number;
    totalClicks: number;
    totalStarsEarned: number;
    critHits: number;
    casinoGamesPlayed: number;
    casinoWins: number;
    totalWagered: number;
  };
  missions: { id: string; description: string; completed: boolean; progress: number; target: number; rewardAmount: number; rewardCurrency: string }[];
}

export function getLevelExp(level: number): number {
  return Math.floor(1000 * Math.pow(1.5, level - 1));
}

interface GameHistory {
  id: string;
  type: 'click' | 'win' | 'bet' | 'purchase' | 'exchange';
  amount: number;
  timestamp: number;
}

interface CasinoHistory {
  id: string;
  game: string;
  bet: number;
  win: number;
  multiplier: number;
  timestamp: number;
}

interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
}

type GameAction =
  | { type: 'CLICK' }
  | { type: 'CLICK_MULTIPLE'; payload: number }
  | { type: 'ADD_CURRENCY'; payload: { currency: 'iz' | 'stars' | 'izp'; amount: number } }
  | { type: 'REMOVE_CURRENCY'; payload: { currency: 'iz' | 'stars' | 'izp'; amount: number } }
  | { type: 'SET_TAB'; payload: string }
  | { type: 'ADD_HISTORY'; payload: GameHistory }
  | { type: 'ADD_CASINO_HISTORY'; payload: CasinoHistory }
  | { type: 'SET_TOAST'; payload: Toast | null }
  | { type: 'BATCH_UPDATE'; payload: Partial<GameState> }
  | { type: 'BUY_SKIN'; payload: string }
  | { type: 'EQUIP_SKIN'; payload: string }
  | { type: 'SET_GAME_MODE'; payload: 'easy' | 'normal' | 'hard' }
  | { type: 'INCREMENT_REFERRAL' }
  | { type: 'ADD_REFERRAL_BONUS'; payload: number }
  | { type: 'COMPLETE_TUTORIAL' }
  | { type: 'LOAD_STATE'; payload: GameState };

const SAVE_KEY = 'izlom_game_state';

const DEFAULT_SKINS = [
  { id: 'default', name: 'Стандарт', color: '#6366f1', price: 0, owned: true, active: true, bonus: 'Базовый' },
  { id: 'gold', name: 'Золотой', color: '#fbbf24', price: 5000, owned: false, active: false, bonus: '+5% к кликам' },
  { id: 'emerald', name: 'Изумруд', color: '#10b981', price: 15000, owned: false, active: false, bonus: '+10% к кликам' },
  { id: 'ruby', name: 'Рубин', color: '#ef4444', price: 30000, owned: false, active: false, bonus: '+15% к кликам' },
  { id: 'diamond', name: 'Алмаз', color: '#06b6d4', price: 50000, owned: false, active: false, bonus: '+20% к кликам' },
  { id: 'cosmic', name: 'Космос', color: '#8b5cf6', price: 75000, owned: false, active: false, bonus: '+25% к кликам' },
  { id: 'inferno', name: 'Инферно', color: '#f97316', price: 100000, owned: false, active: false, bonus: '+30% к кликам' },
  { id: 'frost', name: 'Мороз', color: '#3b82f6', price: 150000, owned: false, active: false, bonus: '+35% к кликам' },
  { id: 'neon', name: 'Неон', color: '#22c55e', price: 200000, owned: false, active: false, bonus: '+40% к кликам' },
  { id: 'shadow', name: 'Тень', color: '#6366f1', price: 300000, owned: false, active: false, bonus: '+50% к кликам' },
  { id: 'royal', name: 'Королевский', color: '#a855f7', price: 1000000, owned: false, active: false, bonus: '+100% к кликам' },
  { id: 'mythic', name: 'Мифический', color: '#ec4899', price: 2000000, owned: false, active: false, bonus: '+150% к кликам' },
  { id: 'legend', name: 'Легенда IZLOM', color: '#facc15', price: 5000000, owned: false, active: false, bonus: '+200% к кликам' },
];

export const SKIN_IMAGES: Record<string, string> = {
  default: '/images/moneta_skin_1.png',
  gold: '/images/moneta_skin_2.png',
  emerald: '/images/moneta_skin_3.png',
  ruby: '/images/moneta_skin_4.png',
  diamond: '/images/moneta_skin_5.png',
  cosmic: '/images/moneta_skin_6.png',
  inferno: '/images/moneta_skin_7.png',
  frost: '/images/moneta_skin_8.png',
  neon: '/images/moneta_skin_9.png',
  shadow: '/images/moneta_skin_10.png',
  royal: '/images/moneta_skin_11.png',
  mythic: '/images/moneta_skin_12.png',
  legend: '/images/moneta_skin_13.png',
};

function mergeSkins(saved?: Array<{ id: string; owned: boolean; active: boolean }>): GameState['skins'] {
  const base: GameState['skins'] = JSON.parse(JSON.stringify(DEFAULT_SKINS));
  if (!saved) return base;
  return base.map(s => {
    const prev = saved.find(p => p.id === s.id);
    return prev ? { ...s, owned: prev.owned, active: prev.active } : s;
  });
}

function loadState(): GameState {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...getDefaultState(),
        ...parsed,
        currency: {
          ...getDefaultState().currency,
          ...parsed.currency,
        },
        skins: mergeSkins(parsed.skins),
        stats: { ...getDefaultState().stats, ...parsed.stats },
        missions: parsed.missions && parsed.missions.length ? parsed.missions : getDefaultState().missions,
      };
    }
  } catch {
    console.warn('Failed to load saved state');
  }
  return getDefaultState();
}

function getDefaultState(): GameState {
  return {
    clickCount: 0,
    currency: {
      iz: 0,
      stars: 0,
      izp: 0,
    },
    activeTab: 'clicker',
    history: [],
    casinoHistory: [],
    toast: null,
    lastSave: Date.now(),
    isOnline: true,
    gameMode: 'normal',
    pokerHands: 0,
    blackjackHands: 0,
    referralCount: 0,
    referralBonus: 0,
    tutorialComplete: false,
    skins: JSON.parse(JSON.stringify(DEFAULT_SKINS)),
    isAdmin: false,
    stats: {
      level: 1,
      experience: 0,
      totalClicks: 0,
      totalStarsEarned: 0,
      critHits: 0,
      casinoGamesPlayed: 0,
      casinoWins: 0,
      totalWagered: 0,
    },
    missions: [
      { id: 'click_1000', description: 'Сделай 1000 кликов', completed: false, progress: 0, target: 1000, rewardAmount: 500, rewardCurrency: 'IZ' },
      { id: 'casino_10', description: 'Сыграй 10 игр в казино', completed: false, progress: 0, target: 10, rewardAmount: 50, rewardCurrency: 'IZP' },
      { id: 'win_5', description: 'Выиграй 5 раз в казино', completed: false, progress: 0, target: 5, rewardAmount: 100, rewardCurrency: 'IZP' },
      { id: 'wager_1000', description: 'Поставь суммарно 1000 IZP', completed: false, progress: 0, target: 1000, rewardAmount: 200, rewardCurrency: 'IZP' },
    ],
  };
}

function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'CLICK': {
      const activeSkin = state.skins.find(s => s.active);
      let multiplier = 1;
      if (activeSkin) {
        const bonusMatch = activeSkin.bonus.match(/(\d+)/);
        if (bonusMatch) multiplier = 1 + parseInt(bonusMatch[0]) / 100;
      }
      const clickMultiplier = Math.floor(state.clickCount / 1000) + 1;
      const izGain = Math.round(1 * multiplier * clickMultiplier);
      return {
        ...state,
        clickCount: state.clickCount + 1,
        currency: {
          ...state.currency,
          iz: state.currency.iz + izGain,
          stars: Math.round((state.currency.stars + 0.01) * 100) / 100,
        },
      };
    }

    case 'CLICK_MULTIPLE': {
      const activeSkin = state.skins.find(s => s.active);
      let multiplier = 1;
      if (activeSkin) {
        const bonusMatch = activeSkin.bonus.match(/(\d+)/);
        if (bonusMatch) multiplier = 1 + parseInt(bonusMatch[0]) / 100;
      }
      const clickMultiplier = Math.floor(state.clickCount / 1000) + 1;
      const izGain = Math.round(action.payload * multiplier * clickMultiplier);
      return {
        ...state,
        clickCount: state.clickCount + action.payload,
        currency: {
          ...state.currency,
          iz: state.currency.iz + izGain,
          stars: Math.round((state.currency.stars + 0.01 * action.payload) * 100) / 100,
        },
      };
    }

    case 'ADD_CURRENCY': {
      const { currency, amount } = action.payload;
      return {
        ...state,
        currency: {
          ...state.currency,
          [currency]: state.currency[currency] + amount,
        },
      };
    }

    case 'REMOVE_CURRENCY': {
      const { currency, amount } = action.payload;
      return {
        ...state,
        currency: {
          ...state.currency,
          [currency]: Math.max(0, state.currency[currency] - amount),
        },
      };
    }

    case 'SET_TAB':
      return { ...state, activeTab: action.payload };

    case 'ADD_HISTORY':
      return { ...state, history: [action.payload, ...state.history].slice(0, 100) };

    case 'ADD_CASINO_HISTORY':
      return { ...state, casinoHistory: [action.payload, ...state.casinoHistory].slice(0, 100) };

    case 'SET_TOAST':
      return { ...state, toast: action.payload };

    case 'BATCH_UPDATE':
      return { ...state, ...action.payload };

    case 'BUY_SKIN': {
      const skin = state.skins.find(s => s.id === action.payload);
      if (!skin || skin.owned || state.currency.iz < skin.price) return state;
      return {
        ...state,
        currency: { ...state.currency, iz: state.currency.iz - skin.price },
        skins: state.skins.map(s => s.id === action.payload ? { ...s, owned: true } : s),
      };
    }

    case 'EQUIP_SKIN': {
      if (!state.skins.find(s => s.id === action.payload)?.owned) return state;
      return {
        ...state,
        skins: state.skins.map(s => ({
          ...s,
          active: s.id === action.payload,
        })),
      };
    }

    case 'SET_GAME_MODE':
      return { ...state, gameMode: action.payload };

    case 'INCREMENT_REFERRAL':
      return { ...state, referralCount: state.referralCount + 1 };

    case 'ADD_REFERRAL_BONUS':
      return { ...state, referralBonus: state.referralBonus + action.payload };

    case 'COMPLETE_TUTORIAL':
      return { ...state, tutorialComplete: true };

    case 'LOAD_STATE':
      return { ...action.payload };

    default:
      return state;
  }
}

interface GameContextType {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
}

const GameContext = createContext<GameContextType | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadState);
  const [isLoading, setIsLoading] = useState(true);

  // Auto-save every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      try {
        const toSave = { ...state, lastSave: Date.now() };
        localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
      } catch {
        console.warn('Failed to save game state');
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [state]);

  // Save on unload
  useEffect(() => {
    const handler = () => {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, lastSave: Date.now() }));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [state]);

  // Loading simulation
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-dark flex items-center justify-center">
        <div className="text-center">
          <div className="relative w-20 h-20 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-violet-500/20" />
            <div className="absolute inset-0 rounded-full border-4 border-t-violet-400 border-r-transparent border-b-violet-400/30 border-l-transparent animate-spin" />
            <img src="/images/clicker_coin.png" className="absolute inset-0 m-auto w-10 h-10 object-contain" alt="" />
          </div>
          <p className="text-lg font-bold text-slate-100">IZLOM</p>
          <p className="text-sm text-slate-500 mt-1">Загрузка...</p>
          <div className="mt-3 w-48 h-1.5 bg-slate-700 rounded-full mx-auto overflow-hidden">
            <div className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full animate-loading-bar" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within GameProvider');
  return context;
}
