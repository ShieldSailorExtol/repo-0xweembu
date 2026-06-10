// Hand-made SVG art for case items (TG-gift style). No external assets.
import type { CSSProperties } from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export type ArtKey =
  | 'star' | 'gift' | 'heart' | 'rocket' | 'ring' | 'cake'
  | 'bear' | 'diamond' | 'crown' | 'trophy' | 'rose' | 'champagne'
  | 'doge' | 'pepe' | 'chad' | 'clown' | 'skull' | 'fire'
  | 'moneybag' | 'alien' | 'poop' | 'cat' | 'coin' | 'bomb';

export const RARITY_META: Record<string, { label: string; color: string; glow: string }> = {
  common: { label: 'Обычный', color: '#94a3b8', glow: 'rgba(148,163,184,0.5)' },
  uncommon: { label: 'Необычный', color: '#22c55e', glow: 'rgba(34,197,94,0.55)' },
  rare: { label: 'Редкий', color: '#3b82f6', glow: 'rgba(59,130,246,0.6)' },
  epic: { label: 'Эпический', color: '#a855f7', glow: 'rgba(168,85,247,0.65)' },
  legendary: { label: 'Легендарный', color: '#f59e0b', glow: 'rgba(245,158,11,0.7)' },
  mythic: { label: 'Мифический', color: '#ef4444', glow: 'rgba(239,68,68,0.75)' },
};

export function Star({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="star-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.5" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path d="M24 4l5.3 12.4 13.4 1.1-10.2 8.8 3.1 13.1L24 32.5 12.4 39.5l3.1-13.1L5.3 17.5l13.4-1.1z"
        fill="url(#star-g)" stroke="#fffbeb" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M24 10l3 7.2 7.6.6-5.8 5 1.8 7.4L24 33" fill="#fff" opacity="0.25" />
    </svg>
  );
}

export function Gift({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="gift-b" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="gift-l" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fcd34d" /><stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect x="8" y="20" width="32" height="22" rx="3" fill="url(#gift-b)" />
      <rect x="6" y="14" width="36" height="9" rx="2.5" fill="#8b5cf6" />
      <rect x="21" y="14" width="6" height="28" fill="url(#gift-l)" />
      <path d="M24 14c-2-6-12-7-12-1 0 4 8 5 12 1z" fill="url(#gift-l)" />
      <path d="M24 14c2-6 12-7 12-1 0 4-8 5-12 1z" fill="url(#gift-l)" />
      <circle cx="24" cy="13" r="2.6" fill="#fde68a" />
    </svg>
  );
}

export function Heart({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="heart-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fb7185" /><stop offset="1" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      <path d="M24 42S6 30 6 17.5C6 11 11 7 16.5 7 20 7 22.7 9 24 11.2 25.3 9 28 7 31.5 7 37 7 42 11 42 17.5 42 30 24 42 24 42z"
        fill="url(#heart-g)" stroke="#fff1f2" strokeWidth="1.2" />
      <path d="M16 14c-2 1-3 3-3 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

export function Rocket({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="rkt-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2e8f0" /><stop offset="1" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      <path d="M24 4c7 4 11 12 11 21l-4 4H17l-4-4C13 16 17 8 24 4z" fill="url(#rkt-g)" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="24" cy="18" r="4" fill="#22d3ee" stroke="#0e7490" strokeWidth="1.4" />
      <path d="M17 29l-5 5 4-1 1 4 3-5z" fill="#f59e0b" />
      <path d="M31 29l5 5-4-1-1 4-3-5z" fill="#f59e0b" />
      <path d="M20 33h8l-2 8-2 3-2-3z" fill="#fb923c" />
    </svg>
  );
}

export function Ring({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path d="M24 14l6 7-6 7-6-7z" fill="#a5f3fc" stroke="#22d3ee" strokeWidth="1.2" />
      <circle cx="24" cy="32" r="11" fill="none" stroke="url(#ring-g)" strokeWidth="4" />
    </svg>
  );
}

export function Cake({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <rect x="9" y="24" width="30" height="16" rx="3" fill="#f9a8d4" />
      <path d="M9 30c4 3 6 0 10 0s6 3 10 0 6 0 10 0" stroke="#fff" strokeWidth="2.4" fill="none" />
      <rect x="22" y="12" width="4" height="9" rx="1.5" fill="#fbbf24" />
      <circle cx="24" cy="11" r="2.2" fill="#f97316" />
    </svg>
  );
}

export function Bear({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <circle cx="14" cy="13" r="5" fill="#b45309" /><circle cx="34" cy="13" r="5" fill="#b45309" />
      <circle cx="24" cy="26" r="15" fill="#d97706" />
      <circle cx="19" cy="23" r="2.2" fill="#1f2937" /><circle cx="29" cy="23" r="2.2" fill="#1f2937" />
      <circle cx="24" cy="29" r="4" fill="#fcd34d" /><circle cx="24" cy="28" r="1.4" fill="#1f2937" />
    </svg>
  );
}

export function Diamond({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="dia-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a5f3fc" /><stop offset="1" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <path d="M14 8h20l8 10-18 22L6 18z" fill="url(#dia-g)" stroke="#cffafe" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M6 18h36M14 8l10 10 10-10M24 18v22" stroke="#0e7490" strokeWidth="1" opacity="0.6" />
    </svg>
  );
}

export function Crown({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="crown-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <path d="M8 36l-2-20 10 7 8-14 8 14 10-7-2 20z" fill="url(#crown-g)" stroke="#fffbeb" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="8" y="36" width="32" height="5" rx="1.5" fill="#b45309" />
      <circle cx="24" cy="20" r="2.4" fill="#ef4444" />
    </svg>
  );
}

export function Trophy({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs>
        <linearGradient id="tr-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <path d="M14 8h20v8a10 10 0 01-20 0z" fill="url(#tr-g)" stroke="#fffbeb" strokeWidth="1.2" />
      <path d="M14 10H8v4a6 6 0 006 5M34 10h6v4a6 6 0 01-6 5" stroke="#f59e0b" strokeWidth="2.2" fill="none" />
      <rect x="21" y="26" width="6" height="8" fill="#b45309" />
      <rect x="15" y="34" width="18" height="5" rx="1.5" fill="#92400e" />
    </svg>
  );
}

export function Rose({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M24 40V22" stroke="#15803d" strokeWidth="2.4" />
      <path d="M24 30c-6 0-9-3-9-3s3 6 9 5z" fill="#16a34a" />
      <circle cx="24" cy="16" r="9" fill="#e11d48" />
      <path d="M24 8c4 2 5 6 5 8s-2 5-5 6c-3-1-5-4-5-6s1-6 5-8z" fill="#fb7185" />
    </svg>
  );
}

export function Champagne({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <rect x="20" y="6" width="8" height="22" rx="2" fill="#16a34a" />
      <rect x="20" y="10" width="8" height="8" fill="#bbf7d0" opacity="0.4" />
      <path d="M16 28h16l-3 10H19z" fill="#fde68a" />
      <rect x="22" y="38" width="4" height="4" fill="#92400e" />
    </svg>
  );
}

export function Doge({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <ellipse cx="24" cy="27" rx="16" ry="14" fill="#e8b86d" />
      <path d="M10 16l6 6-3 3z" fill="#d99b4a" /><path d="M38 16l-6 6 3 3z" fill="#d99b4a" />
      <ellipse cx="24" cy="30" rx="9" ry="8" fill="#f5deb3" />
      <circle cx="18" cy="24" r="2" fill="#1f2937" /><circle cx="30" cy="24" r="2" fill="#1f2937" />
      <ellipse cx="24" cy="31" rx="3" ry="2.2" fill="#1f2937" />
      <path d="M21 35c1 1.5 5 1.5 6 0" stroke="#1f2937" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Pepe({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <ellipse cx="24" cy="28" rx="17" ry="15" fill="#5aa12b" />
      <ellipse cx="16" cy="16" rx="7" ry="6" fill="#5aa12b" /><ellipse cx="32" cy="16" rx="7" ry="6" fill="#5aa12b" />
      <circle cx="16" cy="15" r="3.5" fill="#fff" /><circle cx="32" cy="15" r="3.5" fill="#fff" />
      <circle cx="16" cy="15" r="1.6" fill="#1f2937" /><circle cx="32" cy="15" r="1.6" fill="#1f2937" />
      <path d="M14 32h20c-2 4-18 4-20 0z" fill="#c0392b" />
      <path d="M14 32h20" stroke="#7d2018" strokeWidth="1.4" />
    </svg>
  );
}

export function Chad({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M16 8c8-3 14 1 15 9 1 7-2 14-7 18-4 3-9 1-11-4-3-7-4-19 3-23z" fill="#e7c9a9" />
      <path d="M14 22c2 2 5 2 7 1M24 22c2 1 5 1 7-1" stroke="#8a6a4a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M16 30c3 3 9 3 12 0" stroke="#8a6a4a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M30 12l6-3-2 6z" fill="#cbd5e1" />
    </svg>
  );
}

export function Clown({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <circle cx="24" cy="26" r="14" fill="#fde8d0" />
      <circle cx="12" cy="24" r="5" fill="#ef4444" /><circle cx="36" cy="24" r="5" fill="#ef4444" />
      <circle cx="18" cy="23" r="2" fill="#1f2937" /><circle cx="30" cy="23" r="2" fill="#1f2937" />
      <circle cx="24" cy="28" r="3" fill="#ef4444" />
      <path d="M17 33c4 3 10 3 14 0" stroke="#ef4444" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M14 12c4-4 16-4 20 0" stroke="#3b82f6" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Skull({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M24 6c10 0 16 7 16 16 0 6-3 10-6 12v6H14v-6c-3-2-6-6-6-12C8 13 14 6 24 6z" fill="#e5e7eb" />
      <circle cx="17" cy="22" r="4" fill="#1f2937" /><circle cx="31" cy="22" r="4" fill="#1f2937" />
      <path d="M24 28l-2 5h4z" fill="#1f2937" />
      <path d="M18 38v4M24 38v4M30 38v4" stroke="#9ca3af" strokeWidth="2" />
    </svg>
  );
}

export function Fire({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs><linearGradient id="fire-g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fde047" /><stop offset="0.5" stopColor="#f97316" /><stop offset="1" stopColor="#dc2626" />
      </linearGradient></defs>
      <path d="M24 4c2 8 10 10 10 20a10 10 0 01-20 0c0-5 3-7 4-11 2 3 4 3 4 0 0-4-2-6-2-9z" fill="url(#fire-g)" />
      <path d="M24 22c2 2 3 4 3 7a3 3 0 01-6 0c0-2 2-4 3-7z" fill="#fff7ed" opacity="0.7" />
    </svg>
  );
}

export function MoneyBag({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M16 14h16l-4-6H20z" fill="#a16207" />
      <path d="M14 16c8-3 12-3 20 0 6 4 8 14 4 20-3 5-25 5-28 0-4-6-2-16 4-20z" fill="#ca8a04" />
      <text x="24" y="34" fontSize="14" fontWeight="bold" fill="#fde68a" textAnchor="middle">$</text>
    </svg>
  );
}

export function Alien({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <ellipse cx="24" cy="24" rx="13" ry="16" fill="#4ade80" />
      <ellipse cx="18" cy="22" rx="3.5" ry="5" fill="#0f172a" transform="rotate(-15 18 22)" />
      <ellipse cx="30" cy="22" rx="3.5" ry="5" fill="#0f172a" transform="rotate(15 30 22)" />
      <path d="M21 33c2 1 4 1 6 0" stroke="#15803d" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Poop({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M20 12c-1-3 4-5 6-2 4-1 6 3 4 6 4 0 5 5 2 7 4 1 4 7-1 7H13c-5 0-5-6-1-7-3-2-2-7 2-7-1-3 3-5 7-4z" fill="#8b5a2b" />
      <path d="M16 30h16c2 0 2 5-2 5H18c-4 0-4-5-2-5z" fill="#a16f3d" />
      <circle cx="19" cy="24" r="2" fill="#fff" /><circle cx="29" cy="24" r="2" fill="#fff" />
      <circle cx="19" cy="24" r="1" fill="#1f2937" /><circle cx="29" cy="24" r="1" fill="#1f2937" />
    </svg>
  );
}

export function Cat({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <path d="M12 12l6 8h12l6-8-2 14a14 12 0 01-26 0z" fill="#64748b" />
      <path d="M12 12l3 9-5-2zM36 12l-3 9 5-2z" fill="#475569" />
      <circle cx="19" cy="24" r="2" fill="#22c55e" /><circle cx="29" cy="24" r="2" fill="#22c55e" />
      <path d="M22 29h4M24 29v3M20 31c-3 0-5-1-6-2M28 31c3 0 5-1 6-2" stroke="#1f2937" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Coin({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <defs><linearGradient id="coin-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#d97706" />
      </linearGradient></defs>
      <circle cx="24" cy="24" r="18" fill="url(#coin-g)" stroke="#b45309" strokeWidth="2" />
      <circle cx="24" cy="24" r="13" fill="none" stroke="#fffbeb" strokeWidth="1.5" opacity="0.6" />
      <text x="24" y="30" fontSize="16" fontWeight="bold" fill="#92400e" textAnchor="middle">IZ</text>
    </svg>
  );
}

export function Bomb({ size = 48, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} style={style}>
      <circle cx="22" cy="30" r="13" fill="#1f2937" />
      <circle cx="17" cy="25" r="4" fill="#4b5563" opacity="0.7" />
      <rect x="28" y="12" width="4" height="7" rx="1.5" fill="#6b7280" transform="rotate(35 30 15)" />
      <path d="M33 11c2-2 5-1 5 1" stroke="#f59e0b" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="39" cy="10" r="2.5" fill="#fbbf24" />
    </svg>
  );
}

const MAP = { star: Star, gift: Gift, heart: Heart, rocket: Rocket, ring: Ring, cake: Cake, bear: Bear, diamond: Diamond, crown: Crown, trophy: Trophy, rose: Rose, champagne: Champagne, doge: Doge, pepe: Pepe, chad: Chad, clown: Clown, skull: Skull, fire: Fire, moneybag: MoneyBag, alien: Alien, poop: Poop, cat: Cat, coin: Coin, bomb: Bomb } as const;

export function CaseItemArt({ art, size = 48, className, style }: { art: ArtKey } & IconProps) {
  const Comp = MAP[art] ?? Gift;
  return <Comp size={size} className={className} style={style} />;
}
