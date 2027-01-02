import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import type {Caption} from '../spec';
import {COLORS} from '../theme';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/**
 * Centered bottom caption inside a subtle dark frosted pill for guaranteed legibility
 * over any background. Single line on 16:9; wraps cleanly into at most 2 centered lines on 9:16.
 */
export const Captions: React.FC<{captions: Caption[]}> = ({captions}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const c = tk.caption;

  const active = captions
    .filter((cap) => f >= cap.start && f < cap.end)
    .sort((a, b) => b.start - a.start)[0];
  if (!active) return null;

  const opacity =
    interpolate(f, [active.start, active.start + 5], [0, 1], clamp) *
    interpolate(f, [active.end - 5, active.end], [1, 0], clamp);

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: c.y,
        transform: 'translateY(-50%)',
        display: 'flex',
        justifyContent: 'center',
        padding: `0 ${tk.guide.margin}px`,
        pointerEvents: 'none',
        opacity,
      }}
    >
      <div
        style={{
          maxWidth: c.maxWidth,
          padding: `${c.padY}px ${c.padX}px`,
          borderRadius: c.radius,
          background: COLORS.captionBg,
          border: `1px solid ${COLORS.captionBorder}`,
          boxShadow: '0 8px 26px rgba(0, 0, 0, 0.45)',
          fontSize: c.size,
          fontWeight: 500,
          lineHeight: tk.isPortrait ? 1.38 : 1.24,
          letterSpacing: 0.8 * tk.s,
          color: COLORS.caption,
          textAlign: 'center',
          whiteSpace: tk.isPortrait ? 'normal' : 'nowrap',
          textShadow: '0 1px 8px rgba(0, 0, 0, 0.7)',
        }}
      >
        {active.text}
      </div>
    </div>
  );
};
