import { useState, useEffect } from 'react';
import { Gamepad2, Zap, TrendingUp, Dice5, Trophy, Wallet, ChevronRight, Star } from 'lucide-react';

const STEPS = [
  {
    icon: <Gamepad2 size={48} className="text-violet-400" />,
    title: 'Добро пожаловать в IZLOM Clicker!',
    text: 'Кликай по монете, чтобы зарабатывать Stars ⭐ и IZ 💎. Чем больше кликов — тем выше уровень!',
    color: 'from-violet-500/20 to-purple-500/20',
  },
  {
    icon: <Zap size={48} className="text-amber-400" />,
    title: 'Энергия и прокачка',
    text: 'Следи за энергией — она восстанавливается автоматически. Прокачивай регенерацию, максимум энергии и силу клика.',
    color: 'from-amber-500/20 to-orange-500/20',
  },
  {
    icon: <TrendingUp size={48} className="text-emerald-400" />,
    title: 'Улучшения и скины',
    text: 'В магазине покупай скины для монеты и прокачивай автокликер, удачу и другие бонусы.',
    color: 'from-emerald-500/20 to-teal-500/20',
  },
  {
    icon: <Dice5 size={48} className="text-rose-400" />,
    title: 'Казино',
    text: 'Играй в слоты 🎰, рулетку 🎡, крэш 📈 и другие игры за IZP. Рискуй с умом!',
    color: 'from-rose-500/20 to-pink-500/20',
  },
  {
    icon: <Trophy size={48} className="text-cyan-400" />,
    title: 'Ставки на спорт',
    text: 'Делай ставки на реальные матчи ⚽ и выигрывай IZP по хорошим коэффициентам.',
    color: 'from-cyan-500/20 to-blue-500/20',
  },
  {
    icon: <Wallet size={48} className="text-indigo-400" />,
    title: 'Обмен и вывод',
    text: 'Обменивай Stars на IZ, пополняй баланс через YooKassa и выводи средства.',
    color: 'from-indigo-500/20 to-violet-500/20',
  },
];

export function OnboardingOverlay() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const seen = localStorage.getItem('izlom_onboarding_seen');
    if (!seen) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem('izlom_onboarding_seen', '1');
      setVisible(false);
    } else {
      setStep(s => s + 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem('izlom_onboarding_seen', '1');
    setVisible(false);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="relative w-full max-w-sm glass-strong rounded-2xl p-6 text-center animate-bounce-in">
        <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${current.color} opacity-30 pointer-events-none`} />

        <div className="relative z-10">
          <div className="mx-auto mb-4 w-20 h-20 rounded-2xl bg-slate-800/80 flex items-center justify-center border border-white/10">
            {current.icon}
          </div>

          <h2 className="text-lg font-bold text-slate-100 mb-2">{current.title}</h2>
          <p className="text-sm text-slate-400 leading-relaxed mb-6">{current.text}</p>

          <div className="flex items-center justify-center gap-1.5 mb-6">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step ? 'w-6 bg-violet-400' : i < step ? 'w-1.5 bg-violet-400/50' : 'w-1.5 bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSkip}
              className="flex-1 py-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-300 transition-colors"
            >
              Пропустить
            </button>
            <button
              onClick={handleNext}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 text-white text-sm font-semibold flex items-center justify-center gap-1 btn-press"
            >
              {isLast ? (
                <>
                  <Star size={14} /> Начать игру
                </>
              ) : (
                <>
                  Далее <ChevronRight size={14} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
