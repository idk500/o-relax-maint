import React from 'react';
import {OffthreadVideo, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import type {TimedPiece} from '../spec';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface ClipProps {
  /** one cut: source range + frames + derived playback rate + optional crop/zoom (see spec.ts) */
  piece: TimedPiece;
}

/**
 * Screen recording cut inside the phone screen window.
 * Supports per-piece `cropTop`, `cropBottom`, and `zoom` (in 540x1200 source pixels):
 * - For standard status/nav crops (~64px top/bottom), fills the screen edge-to-edge.
 * - For tall browser-chrome crops (e.g. WebView Browser Tester bar, cropTop > 100), preserves full
 *   horizontal width so page text never clips on the left/right edges while cleanly masking off
 *   the bottom Android nav bar with a gentle dark-teal fade.
 */
export const Clip: React.FC<ClipProps> = ({piece}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.phone;

  const cropTop = piece.cropTop ?? p.cropTop;
  const cropBottom = piece.cropBottom ?? p.cropBottom;
  const zoom = piece.zoom ?? 1;

  const visH = Math.max(1, p.clipH - cropTop - cropBottom);
  const scaleX = p.screenW / p.clipW;
  const scaleY = p.screenH / visH;
  // Cap horizontal overscale at 1.03x so tall top crops never shave side text off narrow pages
  const baseScale = Math.min(Math.max(scaleX, scaleY), scaleX * 1.03);
  const scale = baseScale * zoom;

  const vidW = p.clipW * scale;
  const vidH = p.clipH * scale;
  const left = (p.screenW - vidW) / 2;
  const clipViewportH = Math.min(p.screenH, Math.round(visH * scale));
  const extraH = Math.max(0, visH * scale - p.screenH);
  const top = -cropTop * scale - extraH * 0.2;

  // Delicate 4-frame fade-in on internal piece cuts so jumps feel smooth
  const opacity = piece.start > 0 ? interpolate(f, [0, 4], [0.25, 1], clamp) : 1;
  const needsBottomFade = clipViewportH < p.screenH - 2;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#011110',
        opacity,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: p.screenW,
          height: clipViewportH,
          overflow: 'hidden',
        }}
      >
        <OffthreadVideo
          src={staticFile(piece.file)}
          startFrom={piece.srcStartFrame}
          playbackRate={piece.rate}
          muted
          style={{
            position: 'absolute',
            left,
            top,
            width: vidW,
            height: vidH,
          }}
        />
        {needsBottomFade ? (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 44 * tk.s,
              background: 'linear-gradient(to bottom, rgba(1,17,16,0) 0%, #011110 100%)',
              pointerEvents: 'none',
            }}
          />
        ) : null}
      </div>
    </div>
  );
};
