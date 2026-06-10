import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { GameProvider, useGame } from '@/context/GameContext';
import { ClickerPage } from '@/pages/ClickerPage';
import { CasinoHub } from '@/pages/CasinoHub';
import { SlotsPage } from '@/pages/SlotsPage';
import { RoulettePage } from '@/pages/RoulettePage';
import { PokerPage } from '@/pages/PokerPage';
import { BlackjackPage } from '@/pages/BlackjackPage';
import { DurakPage } from '@/pages/DurakPage';
import { CrashPage } from '@/pages/CrashPage';
import { DicePage } from '@/pages/DicePage';
import { ShopPage } from '@/pages/ShopPage';
import { PaymentPage } from '@/pages/PaymentPage';
import { ExchangePage } from '@/pages/ExchangePage';
import { WithdrawalPage } from '@/pages/WithdrawalPage';
import { SportPage } from '@/pages/SportPage';
import { CasesPage } from '@/pages/CasesPage';
import { TasksPage } from '@/pages/TasksPage';
import { AdminPage } from '@/pages/AdminPage';
import type { GameTab } from '@/types';
import './index.css';

// Bottom Navigation
function BottomNav({ active, onNavigate }: { active: GameTab; onNavigate: (tab: GameTab) => void }) {
  const { state } = useGame();

  const navItems: { id: GameTab; label: string; icon: string }[] = [
    { id: 'clicker', label: 'Кликер', icon: 'tap' },
    { id: 'casino', label: 'Казино', icon: 'dice' },
    { id: 'sport', label: 'Ставки', icon: 'trophy' },
    { id: 'shop', label: 'Скины', icon: 'bag' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50">
      <div className="glass-strong border-t border-white/5">
        <div className="flex items-center justify-around pb-safe">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center gap-0.5 py-2 px-3 min-w-[60px] transition-all btn-press ${
                active === item.id
                  ? 'text-violet-400 scale-105'
                  : 'text-slate-500'
              }`}
            >
              <NavIcon type={item.icon} active={active === item.id} />
              <span className="text-[10px] font-medium">{item.label}</span>
              {item.id === 'clicker' && state.clickCount > 0 && (
                <span className="absolute -top-1 right-1 w-4 h-4 bg-violet-500 rounded-full text-[8px] text-white flex items-center justify-center font-bold">
                  {Math.floor(state.clickCount / 1000)}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}

function NavIcon({ type, active }: { type: string; active: boolean }) {
  const color = active ? '#a78bfa' : '#64748b';
  switch (type) {
    case 'tap':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/>
          <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/>
          <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/>
          <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>
        </svg>
      );
    case 'dice':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5"/>
          <circle cx="8" cy="8" r="1.5" fill={color}/>
          <circle cx="16" cy="16" r="1.5" fill={color}/>
          <circle cx="8" cy="16" r="1.5" fill={color}/>
          <circle cx="16" cy="8" r="1.5" fill={color}/>
        </svg>
      );
    case 'trophy':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
          <path d="M4 22h16"/>
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
        </svg>
      );
    case 'bag':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
          <path d="M3 6h18"/>
          <path d="M16 10a4 4 0 0 1-8 0"/>
        </svg>
      );
    case 'shield':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
      );
    default:
      return null;
  }
}

// Toast Component
function ToastNotification() {
  const { state, dispatch } = useGame();

  useEffect(() => {
    if (state.toast) {
      const timer = setTimeout(() => {
        dispatch({ type: 'SET_TOAST', payload: null });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [state.toast, dispatch]);

  if (!state.toast) return null;

  return (
    <div className="fixed top-4 left-4 right-4 z-[70] flex justify-center animate-slide-down">
      <div className={`px-4 py-3 rounded-xl glass-strong border ${
        state.toast.type === 'success' ? 'border-emerald-500/30' :
        state.toast.type === 'error' ? 'border-red-500/30' :
        'border-blue-500/30'
      }`}>
        <p className={`text-sm font-medium ${
          state.toast.type === 'success' ? 'text-emerald-400' :
          state.toast.type === 'error' ? 'text-red-400' :
          'text-blue-400'
        }`}>
          {state.toast.message}
        </p>
      </div>
    </div>
  );
}

const ADMIN_KEY = 'izlom482';

function isInsideTelegram(): boolean {
  const tg = (window as any).Telegram?.WebApp;
  return Boolean(tg && (tg.initData?.length > 0 || tg.platform !== 'unknown'));
}

function TelegramOnlyGuard({ children }: { children: ReactNode }) {
  const allowBrowser = import.meta.env.DEV || import.meta.env.VITE_ALLOW_BROWSER === '1';
  if (allowBrowser || isInsideTelegram()) return <>{children}</>;
  return (
    <div className="min-h-screen bg-gradient-dark bg-vibrant flex flex-col items-center justify-center p-6 text-center">
      <img src="/images/logo.png" alt="IZLOM" className="w-24 h-24 object-contain mb-4" />
      <h1 className="text-2xl font-extrabold text-white mb-2">IZLOM</h1>
      <p className="text-sm text-slate-400 mb-5">Приложение доступно только внутри Telegram мини-аппа.</p>
      <a href="https://t.me/izlom_games_bot" className="px-6 py-3 rounded-xl gradient-primary text-white font-bold">Открыть в Telegram</a>
    </div>
  );
}

function AppContent() {
  const { state, dispatch } = useGame();
  const [activeTab, setActiveTab] = useState<GameTab>('clicker');
  const [prevTab, setPrevTab] = useState<GameTab>('clicker');
  const [showBackButton, setShowBackButton] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash.replace('#', '');
    if (params.get('admin') === ADMIN_KEY || hash === `admin-${ADMIN_KEY}`) {
      setActiveTab('admin');
      dispatch({ type: 'SET_TAB', payload: 'admin' });
    }
  }, [dispatch]);

  const navigateTo = useCallback((tab: GameTab) => {
    setPrevTab(activeTab);
    setActiveTab(tab);

    // Determine if we should show back button (sub-pages)
    const subPages: GameTab[] = ['slots', 'roulette', 'crash', 'dice', 'poker', 'blackjack', 'durak', 'payment', 'exchange', 'withdrawal', 'cases', 'tasks'];
    setShowBackButton(subPages.includes(tab));

    dispatch({ type: 'SET_TAB', payload: tab });
  }, [activeTab, dispatch]);

  const goBack = useCallback(() => {
    setActiveTab(prevTab);
    setShowBackButton(false);
  }, [prevTab]);

  const renderPage = () => {
    switch (activeTab) {
      case 'clicker':
        return <ClickerPage onNavigate={navigateTo} />;
      case 'casino':
        return <CasinoHub />;
      case 'slots':
        return <SlotsPage onBack={goBack} />;
      case 'roulette':
        return <RoulettePage onBack={goBack} />;
      case 'poker':
        return <PokerPage onBack={goBack} />;
      case 'blackjack':
        return <BlackjackPage onBack={goBack} />;
      case 'durak':
        return <DurakPage onBack={goBack} />;
      case 'crash':
        return <CrashPage onBack={goBack} />;
      case 'dice':
        return <DicePage onBack={goBack} />;
      case 'shop':
        return <ShopPage onBack={goBack} />;
      case 'payment':
        return <PaymentPage onBack={goBack} />;
      case 'exchange':
        return <ExchangePage onBack={goBack} />;
      case 'withdrawal':
        return <WithdrawalPage onBack={goBack} />;
      case 'sport':
        return <SportPage onBack={goBack} />;
      case 'cases':
        return <CasesPage onBack={goBack} />;
      case 'tasks':
        return <TasksPage onBack={goBack} />;
      case 'admin':
        return <AdminPage onBack={goBack} />;
      default:
        return <ClickerPage onNavigate={navigateTo} />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-dark bg-vibrant text-slate-200">
      <ToastNotification />

      <main className="pb-20 relative z-10">
        {renderPage()}
      </main>

      <BottomNav active={activeTab} onNavigate={navigateTo} />
    </div>
  );
}

function App() {
  return (
    <TelegramOnlyGuard>
      <GameProvider>
        <AppContent />
      </GameProvider>
    </TelegramOnlyGuard>
  );
}

export default App;
