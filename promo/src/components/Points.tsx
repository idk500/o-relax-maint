import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';
import type {TimedItem} from '../spec';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface PointsProps {
  label: string;
  items: TimedItem[];
  duration: number;
  /** optional real-app screenshot shown in a phone frame on the right (540x1200 asset in public/) */
  screenshot?: string;
}

/** Real-app still inside the film's phone frame; fades in with the first bullet. */
const Shot: React.FC<{asset: string}> = ({asset}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.phone;
  const k = p.frameW / 470;
  const screenW = p.screenW;
  const screenH = p.screenH;
  const imgH = (screenW / 540) * 1200;
  return (
    <div
      style={{
        position: 'absolute',
        left: tk.w - p.frameW - 96 * tk.s,
        top: p.cy - p.frameH / 2,
        width: p.frameW,
        height: p.frameH,
        borderRadius: p.frameR,
        background: COLORS.frame,
        boxShadow: '0 30px 90px rgba(0,0,0,0.55)',
        opacity: interpolate(f, [6, 26], [0, 1], clamp),
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: (p.frameW - screenW) / 2,
          top: (p.frameH - screenH) / 2,
          width: screenW,
          height: screenH,
          borderRadius: p.screenR,
          overflow: 'hidden',
          background: '#000',
        }}
      >
        <Img
          src={staticFile(asset)}
          style={{position: 'absolute', left: 0, top: (screenH - imgH) / 2, width: screenW, height: imgH}}
        />
      </div>
    </div>
  );
};

/** Muted label top-left, then one bullet per narration line; each item's frame is
 *  anchored to the exit of the first spoken word of its line (see spec.ts). */
export const Points: React.FC<PointsProps> = ({label, items, screenshot}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.points;
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      {screenshot ? <Shot asset={screenshot} /> : null}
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
