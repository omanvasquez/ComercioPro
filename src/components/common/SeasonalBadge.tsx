import React from 'react';

export type SeasonalMode = 'christmas' | 'newyear' | 'none';

export function getSeasonalMode(now: Date = new Date()): SeasonalMode {
  const month = now.getMonth() + 1; // 1-12
  const day = now.getDate(); // 1-31

  if (month === 12 && day >= 1 && day <= 26) {
    return 'christmas';
  }
  if ((month === 12 && day >= 27) || (month === 1 && day <= 2)) {
    return 'newyear';
  }
  return 'none';
}

export function getSeasonalGreetingText(now: Date = new Date()): string | null {
  const mode = getSeasonalMode(now);
  if (mode === 'christmas') return '🎄 ¡Feliz Navidad!';
  if (mode === 'newyear') {
    const targetYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    return `✨ ¡Feliz Año ${targetYear}!`;
  }
  return null;
}

interface SantaHatProps {
  className?: string;
}

/**
 * Pequeño gorro de Santa Claus en SVG posicionado sobre la esquina superior
 * izquierda del contenedor del logo (debe tener `relative`).
 * Se oculta automáticamente fuera de temporada.
 */
export const SantaHat: React.FC<SantaHatProps> = ({ className = '' }) => {
  if (getSeasonalMode() === 'none') return null;

  return (
    <svg
      viewBox="0 0 64 48"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Cuerpo rojo del gorro */}
      <path
        d="M8 34 C12 10, 32 4, 46 14 C53 19, 57 27, 57 32 C54 32, 51 28, 46 24 C38 19, 28 24, 24 34 Z"
        fill="#dc2626"
      />
      {/* Sombra sutil del pliegue */}
      <path
        d="M28 11 C38 10, 48 16, 54 27 C51 25, 48 21, 44 19 C38 16, 33 16, 28 11 Z"
        fill="#b91c1c"
      />
      {/* Borde blanco peluche */}
      <rect x="4" y="30" width="38" height="10" rx="5" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
      {/* Pompón blanco */}
      <circle cx="57" cy="33" r="5.5" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
    </svg>
  );
};

interface SeasonalNoteProps {
  variant?: 'pill' | 'footer';
}

export const SeasonalNote: React.FC<SeasonalNoteProps> = ({ variant = 'footer' }) => {
  const text = getSeasonalGreetingText();
  if (!text) return null;

  if (variant === 'pill') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-200 border border-rose-400/30 whitespace-nowrap">
        {text}
      </span>
    );
  }

  return (
    <p className="text-[11px] font-bold text-rose-600 mt-1 flex items-center gap-1">
      <span>{text}</span>
    </p>
  );
};
