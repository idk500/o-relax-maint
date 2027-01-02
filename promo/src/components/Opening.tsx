import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {BEAT, VERSION} from '../spec';
import {COLORS} from '../theme';
import {RippleEmblem} from './Icons';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Serene O Relax opening: breathing ripple emblem, luminous title, version badge, quiet tribute. */
export const Opening: React.FC<{duration: number}> = ({duration}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const t = tk.title;

  const emblemP = interpolate(f, [0, 24], [0, 1], {...clamp, easing: outCubic});
  const titleP = interpolate(f, [6, 30], [0, 1], {...clamp, easing: outCubic});
  const subP = interpolate(f, [14, 36], [0, 1], {...clamp, easing: outCubic});
  const exit = interpolate(f, [duration - 16, duration], [1, 0], clamp);
  const exitDy = -12 * tk.s * (1 - exit);

  const breath = 0.5 + 0.5 * Math.sin((f / (BEAT * 4)) * Math.PI * 2);

  return (
    <AbsoluteFill>
      {/* Concentric ripple emblem */}
      <div
        style={{
          position: 'absolute',
          left: (tk.w - t.emblemSize) / 2,
          top: t.emblemY - t.emblemSize / 2 + 16 * tk.s * (1 - emblemP) + exitDy,
          opacity: emblemP * exit,
          transform: `scale(${(0.88 + 0.12 * emblemP).toFixed(4)})`,
        }}
      >
        <RippleEmblem size={t.emblemSize} breath={breath} />
      </div>

      {/* Main wordmark */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: t.y - t.size * 0.65 + 22 * tk.s * (1 - titleP) + exitDy,
          textAlign: 'center',
          fontSize: t.size,
          lineHeight: 1.05,
          fontWeight: 700,
          letterSpacing: -2 * tk.s,
          color: COLORS.textBright,
          textShadow: '0 8px 42px rgba(94, 234, 212, 0.28)',
          opacity: titleP * exit,
        }}
      >
        O Relax
      </div>

      {/* Frosted subtitle pill: 社区维护版 · 2.2.37-maint */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: t.subY - t.subSize * 0.8 + 16 * tk.s * (1 - subP) + exitDy,
          display: 'flex',
          justifyContent: 'center',
          opacity: subP * exit,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14 * tk.s,
            padding: `${12 * tk.s}px ${30 * tk.s}px`,
            borderRadius: 999,
            background: COLORS.glassBg,
            border: `1.5px solid ${COLORS.accentBorder}`,
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.28)',
            fontSize: t.subSize,
            fontWeight: 500,
            letterSpacing: 1.5 * tk.s,
            color: COLORS.accentBright,
            lineHeight: 1,
          }}
        >
          <span
            style={{
              width: 9 * tk.s,
              height: 9 * tk.s,
              borderRadius: '50%',
              background: COLORS.accent,
              boxShadow: `0 0 12px ${COLORS.accent}`,
            }}
          />
          <span>社区维护版 · {VERSION}</span>
        </div>
      </div>

      {/* Quiet tribute line */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: t.tributeY + 12 * tk.s * (1 - subP) + exitDy,
          textAlign: 'center',
          fontSize: t.tributeSize,
          letterSpacing: 4 * tk.s,
          color: COLORS.muted,
          opacity: subP * exit * 0.86,
        }}
      >
        致敬曾经的 colorOS
      </div>
    </AbsoluteFill>
  );
};
