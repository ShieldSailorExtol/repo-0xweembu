const SUIT_NAME: Record<string, string> = { '♠': 'spades', '♥': 'hearts', '♦': 'diamonds', '♣': 'clubs' };
const IMG_RANKS = new Set(['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']);

export function cardImageSrc(rank: string, suit: string): string | null {
  const s = SUIT_NAME[suit];
  if (!s || !IMG_RANKS.has(rank)) return null;
  return `/images/${rank}_${s}.png`;
}

export const CARD_BACK_SRC = '/images/back.png';

interface CardPngProps {
  rank: string;
  suit: string;
  width?: number;
  height?: number;
  className?: string;
}

export function CardPng({ rank, suit, width = 64, height = 96, className = '' }: CardPngProps) {
  const src = cardImageSrc(rank, suit);
  if (src) {
    return (
      <img
        src={src}
        width={width}
        height={height}
        draggable={false}
        alt={`${rank}${suit}`}
        className={`rounded-lg shadow-xl select-none object-cover ${className}`}
        style={{ width, height }}
      />
    );
  }
  const red = suit === '♥' || suit === '♦';
  return (
    <div
      className={`rounded-lg bg-white shadow-xl flex flex-col items-center justify-center select-none ${className}`}
      style={{ width, height, color: red ? '#ef4444' : '#1e293b' }}
    >
      <span className="font-bold" style={{ fontSize: height * 0.22 }}>{rank}</span>
      <span style={{ fontSize: height * 0.2 }}>{suit}</span>
    </div>
  );
}

export function CardBackPng({ width = 64, height = 96, className = '' }: { width?: number; height?: number; className?: string }) {
  return (
    <img
      src={CARD_BACK_SRC}
      width={width}
      height={height}
      draggable={false}
      alt="card back"
      className={`rounded-lg shadow-xl select-none object-cover ${className}`}
      style={{ width, height }}
    />
  );
}
