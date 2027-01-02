import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';
import type {TimedItem} from '../spec';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface PointsProps {
  label: string;
  items: TimedItem[];
  duration: number;
}

/** Muted label top-left, then one bullet per narration line; each item's frame is
 *  anchored to the exit of the first spoken word of its line (see spec.ts). */
export const Points: React.FC<PointsProps> = ({label, items}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.points;
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      <div
        style={{
          position: 'absolute',
          left: p.labelX,
          top: p.labelY - p.labelSize / 2,
          height: p.labelSize,
          display: 'flex',
          alignItems: 'center',
          fontSize: p.labelSize,
          lineHeight: 1,
          letterSpacing: p.labelSize / 8,
          color: COLORS.muted,
          opacity: interpolate(f, [0, 15], [0, 1], clamp),
        }}
      >
        {label}
      </div>
      {items.map((item, i) => {
        const prog = interpolate(f, [item.frame, item.frame + 20], [0, 1], {...clamp, easing: outCubic});
        const dy = 24 * tk.s * (1 - prog);
        const y = p.firstY + p.stepY * i;
        return (
          <React.Fragment key={item.text}>
            <div
              style={{
                position: 'absolute',
                left: p.dotX,
                top: y - p.dotSize / 2 + dy,
                width: p.dotSize,
                height: p.dotSize,
                borderRadius: p.dotSize / 2,
                background: COLORS.accent,
                opacity: prog,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: p.textX,
                top: y - p.textSize / 2 + dy,
                height: p.textSize,
                display: 'flex',
                alignItems: 'center',
                fontSize: p.textSize,
                lineHeight: 1,
                color: COLORS.text,
                whiteSpace: 'nowrap',
                opacity: interpolate(f, [item.frame, item.frame + 20], [0, 1], clamp),
              }}
            >
              {item.text}
            </div>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
