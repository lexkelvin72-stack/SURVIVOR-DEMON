import React from 'react';
import { BossCutsceneInfo } from '../../game/types';

interface BossCutsceneOverlayProps {
  cutscene: BossCutsceneInfo;
  onSkip: () => void;
}

export const BossCutsceneOverlay: React.FC<BossCutsceneOverlayProps> = ({
  cutscene,
  onSkip,
}) => {
  const isDragon = cutscene.archetype.startsWith('dragon');
  const isGlutton = cutscene.archetype.startsWith('glutton');

  return (
    <div
      role="status"
      aria-live="assertive"
      data-testid="boss-cutscene"
      className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between overflow-hidden"
    >
      {/* Dramatic Cinematic Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 36%, rgba(8,4,8,0.68) 78%, rgba(5,2,6,0.92) 100%)`,
        }}
      />

      {/* Top Letterbox Bar */}
      <div className="relative z-10 h-16 sm:h-20 bg-[#060408] border-b border-[#8c2d2d]/60 flex items-center justify-between px-6 sm:px-10">
        <div className="flex items-center gap-3 text-xs font-mono-num font-bold tracking-[0.26em] text-[#e5c49b]">
          <span>ONDA {cutscene.wave}</span>
          <span aria-hidden="true">·</span>
          <span style={{ color: cutscene.accentColor }}>
            {isDragon
              ? 'AMEAÇA DRACÔNICA AÉREA'
              : isGlutton
              ? 'ABOMINAÇÃO COLOSSAL'
              : 'CHEFE PROFANO DESPERTO'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onSkip();
          }}
          className="pointer-events-auto px-3.5 py-1.5 text-[11px] font-bold tracking-widest text-[#e8dfd5] bg-[#1b1218]/90 hover:bg-[#3a161c] border border-[#a15c38]/60 cursor-pointer whitespace-nowrap"
        >
          [ESPAÇO] PULAR CENA
        </button>
      </div>

      {/* Center Open Viewport (shows zoomed live Boss entering on the canvas!) */}
      <div className="relative z-10 flex-1 flex flex-col justify-end items-center pb-6 sm:pb-8 px-4">
        <div className="max-w-3xl w-full text-center">
          <div className="flex items-center justify-center gap-3 mb-2">
            <span
              className="h-[1px] w-16 sm:w-24"
              style={{
                background: `linear-gradient(90deg, transparent, ${cutscene.accentColor})`,
              }}
            />
            <span
              className="font-display text-xs sm:text-sm font-bold tracking-[0.3em] hud-text-shadow"
              style={{ color: cutscene.accentColor }}
            >
              {cutscene.epithet}
            </span>
            <span
              className="h-[1px] w-16 sm:w-24"
              style={{
                background: `linear-gradient(270deg, transparent, ${cutscene.accentColor})`,
              }}
            />
          </div>

          <h2 className="font-display text-2xl sm:text-4xl md:text-5xl font-black tracking-[0.14em] text-[#fff6eb] hud-text-shadow leading-tight">
            {cutscene.bossName}
          </h2>

          <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] text-[#d6c5b3] mt-1.5 hud-text-shadow">
            {cutscene.bossTitle}
          </p>

          <p className="text-xs sm:text-sm italic text-[#f0dfd0]/90 mt-2.5 hud-text-shadow">
            “{cutscene.quote}”
          </p>
        </div>
      </div>

      {/* Bottom Letterbox Bar with Smooth Cinematic Progress Rail */}
      <div className="relative z-10 h-14 sm:h-16 bg-[#060408] border-t border-[#8c2d2d]/60 flex flex-col justify-center px-6 sm:px-10">
        <div className="w-full max-w-xl mx-auto h-1 bg-[#1e1419] overflow-hidden">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${Math.round(Math.max(0, Math.min(1, cutscene.progress)) * 100)}%`,
              background: `linear-gradient(90deg, #991b1b, ${cutscene.accentColor})`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
