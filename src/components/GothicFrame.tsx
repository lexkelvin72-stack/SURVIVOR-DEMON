import React, { useEffect, useState } from 'react';
import { getUiFrameDataUrl, onAtlasReady, preloadAllAtlases } from '../game/spriteAtlas';

export type GothicFrameKind = 'portrait' | 'weapon' | 'power' | 'crest';

interface GothicFrameProps {
  kind: GothicFrameKind;
  active?: boolean;
  className?: string;
}

/**
 * Renders the crisp transparent Nano Banana wrought-iron & aged-brass Gothic Steampunk
 * icon border frame seamlessly over portrait, weapon, power, or crest slots.
 */
export const GothicFrame: React.FC<GothicFrameProps> = ({ kind, active = false, className = '' }) => {
  const [src, setSrc] = useState<string | null>(() => getUiFrameDataUrl(kind));

  useEffect(() => {
    preloadAllAtlases();
    const sync = () => setSrc(getUiFrameDataUrl(kind));
    sync();
    return onAtlasReady(sync);
  }, [kind]);

  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 border ${
          active ? 'border-[#f59e0b]/85' : 'border-[#9c6a3e]/55'
        } ${className}`}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`pointer-events-none select-none absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] object-fill pixel-canvas transition-opacity ${
        active ? 'opacity-100 brightness-125 drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]' : 'opacity-90'
      } ${className}`}
    />
  );
};
