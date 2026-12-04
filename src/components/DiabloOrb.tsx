import React from 'react';

interface DiabloOrbProps {
  title: string;
  currentValue: number;
  maxValue: number;
  variant: 'life' | 'mana';
  onClick?: () => void;
  actionHint?: string;
}

export const DiabloOrb: React.FC<DiabloOrbProps> = ({
  title,
  currentValue,
  maxValue,
  variant,
  onClick,
  actionHint,
}) => {
  const pct =
    maxValue > 0 ? Math.max(0, Math.min(100, (currentValue / maxValue) * 100)) : 0;
  const isLife = variant === 'life';

  const gradient = isLife
    ? 'linear-gradient(180deg, #EE3535 0%, #C82323 45%, #751212 100%)'
    : 'linear-gradient(180deg, #5AA1FF 0%, #2D7BDE 45%, #17427C 100%)';

  const glowColor = isLife
    ? 'rgba(200, 35, 35, 0.32)'
    : 'rgba(45, 123, 222, 0.32)';

  const ringColor = isLife ? 'border-[#751212]' : 'border-[#17427C]';
  const titleColor = isLife ? 'text-[#EE3535]' : 'text-[#5AA1FF]';

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <button
        type="button"
        onClick={onClick}
        title={actionHint || 'Click to Full Heal & Restore Mana'}
        className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-[#0F0B09] border-2 ${ringColor} transition-transform duration-150 hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#E5B044]`}
        style={{
          boxShadow: `0 0 24px ${glowColor}, inset 0 2px 8px rgba(0,0,0,0.85)`,
        }}
      >
        {/* Liquid fill rising from bottom */}
        <div
          className="absolute inset-x-0 bottom-0 transition-all duration-300 ease-out"
          style={{
            height: `${pct}%`,
            background: gradient,
          }}
        />

        {/* Top liquid meniscus highlight */}
        {pct > 2 && pct < 98 && (
          <div
            className="absolute inset-x-0 h-[2px] opacity-60 transition-all duration-300"
            style={{
              bottom: `${pct}%`,
              background: isLife ? '#FF8080' : '#99C7FF',
            }}
          />
        )}

        {/* Glass sphere rim reflection */}
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 36%, rgba(0,0,0,0.58) 100%)',
          }}
        />

        {/* Numeric readout */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full h-full drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
          <span className="text-lg sm:text-xl font-bold text-white tabular-nums leading-tight">
            {currentValue}
          </span>
          <span className="text-[11px] font-medium text-white/80 tabular-nums">
            / {maxValue}
          </span>
        </div>
      </button>

      <span
        className={`text-xs font-semibold tracking-wider uppercase ${titleColor}`}
      >
        {title}
      </span>
    </div>
  );
};
