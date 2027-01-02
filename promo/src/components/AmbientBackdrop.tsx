import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {BEAT} from '../spec';
import {COLORS} from '../theme';

interface AmbientBackdropProps {
  /** static frame override for Cover stills (defaults to Remotion current frame) */
  staticFrame?: number;
  /** focal bias for the soft aurora orbs */
  focus?: 'center' | 'right' | 'bottom';
}

/**
 * Serene, meditative O Relax atmospheric backdrop:
 * deep nocturnal teal base, slow BPM-synced breathing emerald/mint aurora orbs,
 * whisper-quiet concentric water-ripple rings, and soft vignette framing.
 */
export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({staticFrame, focus = 'center'}) => {
  const current = useCurrentFrame();
  const f = staticFrame ?? current;
  const tk = useLayout();

  // Gentle 8-beat (~5.3s) and 12-beat (~8s) breathing cycles at 90 BPM
  const phaseA = (f / (BEAT * 8)) * Math.PI * 2;
  const phaseB = (f / (BEAT * 12)) * Math.PI * 2;
  const breath = 0.5 + 0.5 * Math.sin(phaseA);
  const driftX = Math.sin(phaseB) * 56 * tk.s;
  const driftY = Math.cos(phaseA * 0.75) * 42 * tk.s;

  const focusX =
    focus === 'right'
      ? tk.w * 0.76
      : tk.w * 0.5;
  const focusY =
    focus === 'bottom'
      ? tk.h * 0.58
      : tk.isPortrait
        ? tk.h * 0.44
        : tk.h * 0.46;

  const orbPrimaryR = (tk.isPortrait ? 680 : 780) * tk.s;
  const orbSecondaryR = (tk.isPortrait ? 560 : 660) * tk.s;
  const orbTertiaryR = (tk.isPortrait ? 480 : 560) * tk.s;

  // Concentric ripple rings gently expanding over a 16-beat cycle
  const rippleCycle = BEAT * 16;
  const rings = [0, 0.33, 0.66].map((offset) => {
    const t = ((f / rippleCycle) + offset) % 1;
    const radius = (180 + t * (tk.isPortrait ? 580 : 680)) * tk.s;
    const alpha = Math.sin(t * Math.PI) * 0.055;
    return {radius, alpha};
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(125% 110% at 50% 30%, ${COLORS.bgTeal} 0%, ${COLORS.bg} 56%, ${COLORS.bgDeep} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Primary breathing mint-emerald aurora orb */}
      <div
        style={{
          position: 'absolute',
          left: focusX - orbPrimaryR + driftX,
          top: focusY - orbPrimaryR + driftY,
          width: orbPrimaryR * 2,
          height: orbPrimaryR * 2,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(94,234,212,${(0.11 + 0.04 * breath).toFixed(3)}) 0%, rgba(16,118,108,${(0.08 + 0.025 * breath).toFixed(3)}) 38%, rgba(2,19,18,0) 70%)`,
        }}
      />

      {/* Secondary deep-ocean teal counterbalance orb (upper-left) */}
      <div
        style={{
          position: 'absolute',
          left: tk.w * 0.16 - orbSecondaryR - driftX * 0.7,
          top: tk.h * 0.22 - orbSecondaryR - driftY * 0.6,
          width: orbSecondaryR * 2,
          height: orbSecondaryR * 2,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(20,148,136,${(0.10 + 0.03 * (1 - breath)).toFixed(3)}) 0%, rgba(10,64,62,0.05) 45%, rgba(2,19,18,0) 72%)`,
        }}
      />

      {/* Tertiary warm-jade depth glow (lower-right) */}
      <div
        style={{
          position: 'absolute',
          left: tk.w * 0.84 - orbTertiaryR + driftX * 0.5,
          top: tk.h * 0.78 - orbTertiaryR - driftY * 0.5,
          width: orbTertiaryR * 2,
          height: orbTertiaryR * 2,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(45,212,191,${(0.075 + 0.025 * breath).toFixed(3)}) 0%, rgba(8,52,48,0.03) 48%, rgba(2,19,18,0) 74%)`,
        }}
      />

      {/* Whisper-quiet concentric ripple rings */}
      <svg
        width={tk.w}
        height={tk.h}
        viewBox={`0 0 ${tk.w} ${tk.h}`}
        style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}
      >
        {rings.map((r, i) => (
          <circle
            key={i}
            cx={focusX}
            cy={focusY}
            r={r.radius}
            fill="none"
            stroke={`rgba(153, 246, 228, ${r.alpha.toFixed(4)})`}
            strokeWidth={1.25 * tk.s}
          />
        ))}
      </svg>

      {/* Subtle fine atmospheric grid/dot shimmer & edge vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(153,246,228,0.038) 1px, transparent 1px)',
          backgroundSize: `${Math.round(36 * tk.s)}px ${Math.round(36 * tk.s)}px`,
          maskImage: 'radial-gradient(ellipse 75% 70% at 50% 48%, black 15%, transparent 90%)',
          WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 48%, black 15%, transparent 90%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 88% 84% at 50% 50%, rgba(2,19,18,0) 56%, rgba(1,8,8,0.62) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};
