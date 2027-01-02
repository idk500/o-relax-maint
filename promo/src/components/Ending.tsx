import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {BEAT, ENDING} from '../spec';
import {COLORS} from '../theme';
import {RippleEmblem} from './Icons';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/**
 * Elevated dark-glass centerpiece ending card displaying all 5 lines from ENDING in spec.ts:
 * project homepage, feedback channels, warm tribute to oddo, comment invitation, and disclaimer.
 */
export const Ending: React.FC<{duration: number}> = ({duration}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const e = tk.ending;
  const c = e.card;

  const enter = interpolate(f, [0, 26], [0, 1], {...clamp, easing: outCubic});
  const subEnter = interpolate(f, [12, 36], [0, 1], {...clamp, easing: outCubic});
  const exit = interpolate(f, [duration - 28, duration], [1, 0], clamp);
  const dy = 18 * tk.s * (1 - enter);
  const breath = 0.5 + 0.5 * Math.sin((f / (BEAT * 5)) * Math.PI * 2);

  return (
    <AbsoluteFill style={{opacity: exit}}>
      {/* Elevated frosted dark-glass centerpiece card */}
      <div
        style={{
          position: 'absolute',
          left: c.x,
          top: c.y + dy,
          width: c.w,
          height: c.h,
          borderRadius: c.radius,
          background:
            'linear-gradient(155deg, rgba(12, 42, 40, 0.78) 0%, rgba(5, 22, 21, 0.84) 100%)',
          border: `1.5px solid ${COLORS.accentBorder}`,
          boxShadow:
            '0 32px 92px rgba(0, 0, 0, 0.56), 0 0 68px rgba(94, 234, 212, 0.12), inset 0 1px 0 rgba(255,255,255,0.10)',
          padding: `${c.padY}px ${c.padX}px`,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: enter,
        }}
      >
        {/* Top emblem */}
        <RippleEmblem size={e.emblemSize} breath={breath} />

        {/* Project homepage pill (ENDING.address) */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: `${16 * tk.s}px ${34 * tk.s}px`,
            borderRadius: 999,
            background: 'rgba(94, 234, 212, 0.13)',
            border: `1.5px solid rgba(94, 234, 212, 0.44)`,
            boxShadow: '0 0 32px rgba(94, 234, 212, 0.14)',
            fontSize: e.rows[0].size,
            fontWeight: 700,
            color: COLORS.accentBright,
            letterSpacing: 0.6 * tk.s,
            textAlign: 'center',
            lineHeight: 1.25,
          }}
        >
          {ENDING.address}
        </div>

        {/* Feedback channels (ENDING.feedback) */}
        <div
          style={{
            fontSize: e.rows[1].size,
            fontWeight: 500,
            color: COLORS.textBright,
            textAlign: 'center',
            lineHeight: 1.35,
            letterSpacing: 0.5 * tk.s,
          }}
        >
          {ENDING.feedback}
        </div>

        {/* Soft luminous hairline divider */}
        <div
          style={{
            width: '62%',
            height: 1.5 * tk.s,
            background:
              'linear-gradient(90deg, rgba(94,234,212,0) 0%, rgba(94,234,212,0.42) 50%, rgba(94,234,212,0) 100%)',
          }}
        />

        {/* Warm tribute + comment invitation (ENDING.thanks + ENDING.invite) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18 * tk.s,
            opacity: subEnter,
          }}
        >
          <div
            style={{
              fontSize: e.rows[2].size,
              fontWeight: 500,
              color: COLORS.muted,
              textAlign: 'center',
              letterSpacing: 1.5 * tk.s,
              lineHeight: 1.3,
            }}
          >
            {ENDING.thanks}
          </div>
          <div
            style={{
              fontSize: e.rows[3].size,
              fontWeight: 500,
              color: COLORS.text,
              textAlign: 'center',
              letterSpacing: 0.6 * tk.s,
              lineHeight: 1.35,
            }}
          >
            {ENDING.invite}
          </div>
        </div>
      </div>

      {/* Bottom disclaimer (ENDING.disclaimer) */}
      <div
        style={{
          position: 'absolute',
          left: 48 * tk.s,
          right: 48 * tk.s,
          top: e.disclaimerY - e.disclaimerSize * 0.6,
          textAlign: 'center',
          fontSize: e.disclaimerSize,
          color: COLORS.muted,
          letterSpacing: 1 * tk.s,
          opacity: subEnter * 0.85,
        }}
      >
        {ENDING.disclaimer}
      </div>
    </AbsoluteFill>
  );
};
