import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

const BANNERS = ['/images/banner_ad_1.png', '/images/banner_ad_2.png', '/images/banner_ad_3.png'];

export function AdBanner({ className = '' }: { className?: string }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx(i => (i + 1) % BANNERS.length), 6000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-white/10 ${className}`} style={{ aspectRatio: '3.2 / 1' }}>
      <AnimatePresence mode="wait">
        <motion.img
          key={idx}
          src={BANNERS[idx]}
          alt=""
          className="absolute inset-0 w-full h-full object-cover select-none"
          draggable={false}
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
        />
      </AnimatePresence>
      <div className="absolute bottom-1.5 right-2 flex gap-1">
        {BANNERS.map((_, i) => (
          <span key={i} className={`w-1.5 h-1.5 rounded-full ${i === idx ? 'bg-white' : 'bg-white/30'}`} />
        ))}
      </div>
    </div>
  );
}
