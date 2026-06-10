import { useGame } from '@/context/GameContext';
import { CheckCircle, XCircle, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export function Toast() {
  const { state } = useGame();

  return (
    <AnimatePresence>
      {state.toast && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-20 left-4 right-4 z-[80] flex justify-center"
        >
          <div className={`flex items-center gap-3 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl border ${
            state.toast.type === 'success'
              ? 'bg-green-500/15 border-green-500/30 text-green-300'
              : state.toast.type === 'error'
              ? 'bg-red-500/15 border-red-500/30 text-red-300'
              : 'bg-slate-800/90 border-white/10 text-slate-300'
          }`}>
            {state.toast.type === 'success' && <CheckCircle size={18} />}
            {state.toast.type === 'error' && <XCircle size={18} />}
            {state.toast.type === 'info' && <Info size={18} />}
            <span className="text-sm font-medium">{state.toast.message}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
