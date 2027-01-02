import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import type {TimedShot} from '../spec';
import {COLORS} from '../theme';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface ProgressBarProps {
  shots: TimedShot[];
  totalFrames: number;
}

/**
 * Understated top chapter progress hairline: one delicate translucent segment per shot,
 * gently filling in soft mint as the film breathes forward.
 */
export const ProgressBar: React.FC<ProgressBarProps> = ({shots, totalFrames}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.progress;

  // Fade in quietly after Opening settles and fade out gracefully into Ending fade
  const opacity =
    interpolate(f, [18, 42], [0, 1], clamp) *
    interpolate(f, [totalFrames - 36, totalFrames - 8], [1, 0], clamp);

  if (opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: p.marginX,
        right: p.marginX,
        top: p.top,
        height: p.height,
        display: 'flex',
        gap: p.gap,
        opacity,
        pointerEvents: 'none',
      }}
    >
      {shots.map((shot) => {
        const fill = interpolate(f, [shot.start, shot.start + shot.dur], [0, 1], clamp);
        return (
          <div
            key={shot.id}
            style={{
              flex: shot.dur,
              height: '100%',
              borderRadius: p.height,
              background: 'rgba(153, 246, 228, 0.14)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${(fill * 100).toFixed(2)}%`,
                height: '100%',
                borderRadius: p.height,
                background: `linear-gradient(90deg, rgba(94,234,212,0.55) 0%, ${COLORS.accent} 100%)`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
