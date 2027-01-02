import React from 'react';
import {AbsoluteFill} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';

const INTERACTIVE_COLOR = '#ffb84d';

/**
 * Review-only overlay: title-safe margins, caption pill band, Bilibili top-right
 * interactive component safe zone (16:9), and platform bottom UI zone (120px 16:9 / 220px 9:16).
 * Rendered only when Promo receives {guides: true}; never exported in the final film.
 */
export const Guides: React.FC = () => {
  const tk = useLayout();
  const m = tk.guide.margin;
  const bandH = (tk.isPortrait ? tk.caption.size * 2.76 : tk.caption.size * 1.24) + tk.caption.padY * 2;
  const bandTop = tk.caption.y - bandH / 2;
  const {interactiveTopRight, platformBottom} = tk.safeZones;

  const box: React.CSSProperties = {
    position: 'absolute',
    border: `2px dashed ${COLORS.guide}`,
    opacity: 0.78,
    boxSizing: 'border-box',
  };

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* Outer title-safe frame */}
      <div style={{...box, left: m, top: m, right: m, bottom: tk.guide.bottom}} />
      {/* Caption pill band */}
      <div style={{...box, left: m, top: bandTop, width: tk.w - 2 * m, height: bandH, borderStyle: 'dotted'}} />
      {/* Platform bottom UI / player control bar forbidden zone */}
      <div
        style={{
          position: 'absolute',
          left: platformBottom.x,
          top: platformBottom.y,
          width: platformBottom.w,
          height: platformBottom.h,
          background: 'rgba(255, 93, 143, 0.12)',
          borderTop: `2px dashed ${COLORS.guide}`,
          boxSizing: 'border-box',
        }}
      />
      {/* Bilibili fixed top-right interactive component safe zone (16:9) */}
      {interactiveTopRight ? (
        <div
          style={{
            position: 'absolute',
            left: interactiveTopRight.x,
            top: interactiveTopRight.y,
            width: interactiveTopRight.w,
            height: interactiveTopRight.h,
            border: `2.5px dashed ${INTERACTIVE_COLOR}`,
            background: 'rgba(255, 184, 77, 0.12)',
            borderRadius: 12 * tk.s,
            boxSizing: 'border-box',
          }}
        >
          <div style={tagObject(10, 10, INTERACTIVE_COLOR)}>
            Bilibili interactive top-right ({Math.round(interactiveTopRight.w)}×{Math.round(interactiveTopRight.h)})
          </div>
        </div>
      ) : null}

      {/* Centre line */}
      <div
        style={{
          position: 'absolute',
          left: tk.w / 2 - 1,
          top: m,
          width: 2,
          height: tk.h - tk.guide.bottom - m,
          background: COLORS.guide,
          opacity: 0.25,
        }}
      />
      <div style={tagObject(m, m)}>safe {Math.round(m)}px</div>
      <div style={tagObject(m, bandTop - 28)}>caption band</div>
      <div style={{...tagObject(m, platformBottom.y + 8), left: undefined, right: m}}>
        platform bottom {Math.round(platformBottom.h)}px
      </div>
    </AbsoluteFill>
  );
};

const tagObject = (left: number, top: number, color: string = COLORS.guide): React.CSSProperties => ({
  position: 'absolute',
  left,
  top,
  fontSize: 18,
  fontWeight: 600,
  color,
  background: 'rgba(0,0,0,0.72)',
  padding: '2px 8px',
  borderRadius: 4,
  whiteSpace: 'nowrap',
});
