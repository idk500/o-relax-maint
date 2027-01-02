import React from 'react';
import {AbsoluteFill} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';

/** Review-only overlay: title-safe margins, caption band, centre cross.
 *  Rendered only when the Promo composition is given {guides: true}; never in the film. */
export const Guides: React.FC = () => {
  const tk = useLayout();
  const m = tk.guide.margin;
  const bandTop = tk.caption.y - tk.caption.size / 2 - 8;
  const bandH = tk.caption.size + 16;
  const box: React.CSSProperties = {
    position: 'absolute',
    border: `2px dashed ${COLORS.guide}`,
    opacity: 0.75,
  };
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{...box, left: m, top: m, right: m, bottom: tk.guide.bottom}} />
      <div style={{...box, left: m, top: bandTop, width: tk.w - 2 * m, height: bandH, borderStyle: 'dotted'}} />
      <div style={{...box, left: 0, right: 0, top: tk.h - tk.guide.bottom, borderStyle: 'dotted'}} />
      <div style={{position: 'absolute', left: tk.w / 2 - 1, top: m, width: 2, height: tk.h - tk.guide.bottom - m, background: COLORS.guide, opacity: 0.25}} />
      <div style={tagObject(m, m)}>safe {m}px</div>
      <div style={tagObject(m, bandTop - 28)}>caption band</div>
      <div style={tagObject(m, tk.h - tk.guide.bottom - 28)}>bottom {tk.guide.bottom}px</div>
    </AbsoluteFill>
  );
};

const tagObject = (left: number, top: number): React.CSSProperties => ({
  position: 'absolute',
  left,
  top,
  fontSize: 20,
  color: COLORS.guide,
  background: 'rgba(0,0,0,0.6)',
  padding: '2px 8px',
});
