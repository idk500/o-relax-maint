import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';
import type {Caption} from '../spec';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Spoken line as a one-line caption in the bottom band (never for title / ending). */
export const Captions: React.FC<{captions: Caption[]}> = ({captions}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const active = captions
    .filter((c) => f >= c.start && f < c.end)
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
        top: tk.caption.y - tk.caption.size / 2 - 4,
        height: tk.caption.size + 8,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: tk.caption.size,
        lineHeight: 1,
        letterSpacing: 1,
        color: COLORS.caption,
        textShadow: '0 2px 10px rgba(0,0,0,0.85)',
        whiteSpace: 'nowrap',
        opacity,
      }}
    >
      {active.text}
    </div>
  );
};
