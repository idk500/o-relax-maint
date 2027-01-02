import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';

interface PhoneProps {
  duration: number;
  children: React.ReactNode;
}

/** Phone frame centred on the canvas (position + size from layout tokens); the screen
 *  window crops the status / navigation bars of the 540x1200 recordings. Slow zoom 1 -> 1.04. */
export const Phone: React.FC<PhoneProps> = ({duration, children}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.phone;
  const scale = interpolate(f, [0, Math.max(1, duration - 1)], [1, 1.04]);
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      <div
        style={{
          position: 'absolute',
          left: p.cx - p.frameW / 2,
          top: p.cy - p.frameH / 2,
          width: p.frameW,
          height: p.frameH,
          borderRadius: p.frameR,
          background: COLORS.frame,
          transform: `scale(${scale})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: (p.frameW - p.screenW) / 2,
            top: (p.frameH - p.screenH) / 2,
            width: p.screenW,
            height: p.screenH,
            borderRadius: p.screenR,
            overflow: 'hidden',
            background: '#000',
          }}
        >
          {children}
        </div>
      </div>
    </AbsoluteFill>
  );
};
