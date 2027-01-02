import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import type {TimedPiece} from '../spec';
import {COLORS} from '../theme';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface PhoneProps {
  duration: number;
  badge?: string;
  pieces?: TimedPiece[];
  children: React.ReactNode;
}

/**
 * Sleek matte-obsidian glass phone bezel with soft mint rim-light, subtle ambient shadow,
 * slow breathing zoom, and a data-driven floating context pill (left side on 16:9, top on 9:16).
 */
export const Phone: React.FC<PhoneProps> = ({duration, badge, pieces = [], children}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = tk.phone;
  const b = p.badge;

  const enter = interpolate(f, [0, 12], [0, 1], {...clamp, easing: outCubic});
  const exit = interpolate(f, [duration - 10, duration], [1, 0], clamp);
  const opacity = enter * exit;
  const dy = 14 * tk.s * (1 - enter) - 8 * tk.s * (1 - exit);
  const scale = interpolate(f, [0, Math.max(1, duration - 1)], [1, p.maxZoom], clamp);

  // Active piece for step indicator + live piece caption
  const activeIdx = pieces.findIndex((pc) => f >= pc.start && f < pc.start + pc.frames);
  const activePiece = activeIdx >= 0 ? pieces[activeIdx] : pieces[pieces.length - 1];

  return (
    <AbsoluteFill style={{opacity}}>
      {/* Floating context badge (zero overlap with phone or captions) */}
      {badge ? (
        <div
          style={{
            position: 'absolute',
            left: b.x,
            top: b.y + dy * 0.6,
            width: b.w,
            display: 'flex',
            flexDirection: 'column',
            alignItems: b.align === 'center' ? 'center' : 'flex-start',
            gap: 12 * tk.s,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12 * tk.s,
              padding: `${12 * tk.s}px ${24 * tk.s}px`,
              borderRadius: 999,
              background: COLORS.glassBg,
              border: `1.5px solid ${COLORS.accentBorder}`,
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.34)',
            }}
          >
            <span
              style={{
                width: 9 * tk.s,
                height: 9 * tk.s,
                borderRadius: '50%',
                background: COLORS.accent,
                boxShadow: `0 0 10px ${COLORS.accent}`,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: b.titleSize,
                fontWeight: 600,
                color: COLORS.textBright,
                letterSpacing: 1 * tk.s,
                lineHeight: 1,
                whiteSpace: 'nowrap',
              }}
            >
              {badge}
            </span>
          </div>

          {/* Live step subtitle + subtle progress dots when pieces provide captions */}
          {activePiece?.caption ? (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12 * tk.s,
                paddingLeft: b.align === 'left' ? 14 * tk.s : 0,
              }}
            >
              <span
                style={{
                  fontSize: b.subSize,
                  color: COLORS.accentBright,
                  letterSpacing: 1 * tk.s,
                  lineHeight: 1,
                }}
              >
                {activePiece.caption}
              </span>
              {pieces.length > 1 ? (
                <div style={{display: 'flex', alignItems: 'center', gap: 6 * tk.s}}>
                  {pieces.map((_, idx) => (
                    <span
                      key={idx}
                      style={{
                        width: (idx === activeIdx ? 18 : 6) * tk.s,
                        height: 6 * tk.s,
                        borderRadius: 999,
                        background:
                          idx === activeIdx
                            ? COLORS.accent
                            : idx < activeIdx
                              ? 'rgba(94, 234, 212, 0.45)'
                              : 'rgba(148, 178, 174, 0.28)',
                      }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Soft mint halo behind the phone */}
      <div
        style={{
          position: 'absolute',
          left: p.cx - p.frameW * 0.9,
          top: p.cy - p.frameH * 0.62,
          width: p.frameW * 1.8,
          height: p.frameH * 1.24,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(94,234,212,0.14) 0%, rgba(16,118,108,0.06) 44%, rgba(2,19,18,0) 72%)',
          pointerEvents: 'none',
        }}
      />

      {/* Sleek matte-obsidian phone chassis */}
      <div
        style={{
          position: 'absolute',
          left: p.cx - p.frameW / 2,
          top: p.cy - p.frameH / 2 + dy,
          width: p.frameW,
          height: p.frameH,
          borderRadius: p.frameR,
          background: `linear-gradient(155deg, #243634 0%, ${COLORS.frame} 34%, ${COLORS.frameInner} 100%)`,
          border: `1.5px solid ${COLORS.frameRim}`,
          boxShadow:
            '0 36px 96px rgba(0, 0, 0, 0.64), 0 0 64px rgba(94, 234, 212, 0.12), inset 0 1px 0 rgba(255,255,255,0.14)',
          transform: `scale(${scale.toFixed(4)})`,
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
            background: '#050c0b',
          }}
        >
          {children}
        </div>
      </div>
    </AbsoluteFill>
  );
};
