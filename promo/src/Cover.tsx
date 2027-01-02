// Cover art for O Relax Promo v5: 16:9, 4:3, and 9:16.
// Unified serene deep-teal + luminous mint visual language, crisp phone bezel with
// clean status-bar crop, high-contrast frosted pills, and thumbnail-scale legibility.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {AmbientBackdrop} from './components/AmbientBackdrop';
import {RippleEmblem} from './components/Icons';
import {VERSION} from './spec';
import {COLORS, FONT} from './theme';

type Ratio = '16x9' | '4x3' | '9x16';

const PILLS = ['Android 16 不再闪退', '离线可用', '多轨混音 · 定时关闭'] as const;
const URL = 'idk500.github.io/o-relax-maint';
const DISCLAIMER = '非官方社区维护，与 oddo 无关联';
const TRIBUTE = '致敬曾经的 colorOS';

/** Phone mock-up showing public/cover-mixer.png (540x1200) with clean status & nav crop. */
const PhoneShot: React.FC<{cx: number; cy: number; frameW: number}> = ({cx, cy, frameW}) => {
  const k = frameW / 470;
  const frameH = 928 * k;
  const screenW = 442 * k;
  const screenH = 900 * k;
  const cropTop = 64;
  const cropBottom = 64;
  const visH = 1200 - cropTop - cropBottom;
  const imgScale = Math.max(screenW / 540, screenH / visH);
  const imgW = 540 * imgScale;
  const imgH = 1200 * imgScale;

  return (
    <>
      {/* Focused mint halo behind phone */}
      <div
        style={{
          position: 'absolute',
          left: cx - frameW * 1.15,
          top: cy - frameH * 0.65,
          width: frameW * 2.3,
          height: frameH * 1.3,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(94,234,212,0.22) 0%, rgba(16,118,108,0.10) 42%, rgba(2,19,18,0) 70%)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: cx - frameW / 2,
          top: cy - frameH / 2,
          width: frameW,
          height: frameH,
          borderRadius: 48 * k,
          background: `linear-gradient(155deg, #273c39 0%, ${COLORS.frame} 34%, ${COLORS.frameInner} 100%)`,
          border: `2px solid rgba(153, 246, 228, 0.34)`,
          boxShadow:
            '0 38px 98px rgba(0,0,0,0.68), 0 0 64px rgba(94,234,212,0.16), inset 0 1px 0 rgba(255,255,255,0.16)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: (frameW - screenW) / 2,
            top: (frameH - screenH) / 2,
            width: screenW,
            height: screenH,
            borderRadius: 36 * k,
            overflow: 'hidden',
            background: '#050c0b',
          }}
        >
          <Img
            src={staticFile('cover-mixer.png')}
            style={{
              position: 'absolute',
              left: (screenW - imgW) / 2,
              top: -cropTop * imgScale,
              width: imgW,
              height: imgH,
            }}
          />
        </div>
      </div>
    </>
  );
};

/** High-contrast frosted feature pill engineered to read crisply at small Bilibili thumbnail sizes. */
const Pill: React.FC<{size: number; children: React.ReactNode}> = ({size, children}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: size * 0.34,
      height: size * 2.15,
      padding: `0 ${size * 0.78}px`,
      borderRadius: size * 1.1,
      border: '2px solid rgba(94, 234, 212, 0.56)',
      background: 'linear-gradient(135deg, rgba(16, 60, 56, 0.90) 0%, rgba(7, 31, 29, 0.92) 100%)',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.36)',
      color: COLORS.textBright,
      fontSize: size,
      fontWeight: 600,
      lineHeight: 1,
      whiteSpace: 'nowrap',
    }}
  >
    <span
      style={{
        width: size * 0.28,
        height: size * 0.28,
        borderRadius: '50%',
        background: COLORS.accent,
        boxShadow: `0 0 8px ${COLORS.accent}`,
        flexShrink: 0,
      }}
    />
    <span>{children}</span>
  </div>
);

const Shell: React.FC<{focus?: 'center' | 'right' | 'bottom'; children: React.ReactNode}> = ({
  focus = 'right',
  children,
}) => (
  <AbsoluteFill style={{backgroundColor: COLORS.bg, fontFamily: FONT, color: COLORS.text}}>
    <AmbientBackdrop staticFrame={54} focus={focus} />
    {children}
  </AbsoluteFill>
);

/** 1920x1080 — B站 / 横版封面 */
export const Cover16x9: React.FC = () => (
  <Shell focus="right">
    {/* Eyebrow: 社区维护版 + 致敬曾经的 colorOS directly below */}
    <div style={{position: 'absolute', left: 128, top: 156, display: 'flex', alignItems: 'center', gap: 18}}>
      <RippleEmblem size={68} breath={0.65} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
        <div
          style={{
            fontSize: 48,
            fontWeight: 700,
            letterSpacing: 6,
            lineHeight: 1,
            color: COLORS.accentBright,
          }}
        >
          社区维护版
        </div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 500,
            letterSpacing: 3,
            lineHeight: 1,
            color: COLORS.muted,
          }}
        >
          {TRIBUTE}
        </div>
      </div>
    </div>

    {/* Main title */}
    <div
      style={{
        position: 'absolute',
        left: 122,
        top: 292,
        fontSize: 224,
        fontWeight: 800,
        lineHeight: 1,
        letterSpacing: -4,
        color: COLORS.textBright,
        textShadow: '0 10px 48px rgba(94, 234, 212, 0.24)',
      }}
    >
      O Relax
    </div>

    {/* Version + compatibility */}
    <div
      style={{
        position: 'absolute',
        left: 130,
        top: 544,
        fontSize: 38,
        fontWeight: 500,
        color: COLORS.muted,
        letterSpacing: 1,
      }}
    >
      {VERSION} · Android 8.0 及以上
    </div>

    {/* High-contrast selling-point pills */}
    <div style={{position: 'absolute', left: 128, top: 632, width: 1080, display: 'flex', flexWrap: 'wrap', gap: 18}}>
      {PILLS.map((p) => (
        <Pill key={p} size={32}>
          {p}
        </Pill>
      ))}
    </div>

    {/* Punchy project URL badge + disclaimer */}
    <div
      style={{
        position: 'absolute',
        left: 128,
        top: 842,
        display: 'inline-flex',
        alignItems: 'center',
        padding: '14px 28px',
        borderRadius: 18,
        background: 'rgba(94, 234, 212, 0.14)',
        border: '1.5px solid rgba(94, 234, 212, 0.44)',
        fontSize: 46,
        fontWeight: 700,
        color: COLORS.accentBright,
        letterSpacing: 0.8,
        lineHeight: 1,
      }}
    >
      {URL}
    </div>
    <div
      style={{
        position: 'absolute',
        left: 132,
        top: 944,
        fontSize: 26,
        color: COLORS.muted,
        letterSpacing: 1,
      }}
    >
      {DISCLAIMER}
    </div>

    <PhoneShot cx={1506} cy={534} frameW={430} />
  </Shell>
);

/** 1440x1080 — 4:3 封面 */
export const Cover4x3: React.FC = () => (
  <Shell focus="right">
    <div style={{position: 'absolute', left: 88, top: 150, display: 'flex', alignItems: 'center', gap: 16}}>
      <RippleEmblem size={60} breath={0.65} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
        <div
          style={{
            fontSize: 42,
            fontWeight: 700,
            letterSpacing: 5,
            lineHeight: 1,
            color: COLORS.accentBright,
          }}
        >
          社区维护版
        </div>
        <div style={{fontSize: 23, fontWeight: 500, letterSpacing: 2.5, lineHeight: 1, color: COLORS.muted}}>
          {TRIBUTE}
        </div>
      </div>
    </div>

    <div
      style={{
        position: 'absolute',
        left: 84,
        top: 278,
        fontSize: 182,
        fontWeight: 800,
        lineHeight: 1,
        letterSpacing: -3,
        color: COLORS.textBright,
        textShadow: '0 10px 44px rgba(94, 234, 212, 0.24)',
      }}
    >
      O Relax
    </div>

    <div style={{position: 'absolute', left: 90, top: 486, fontSize: 32, fontWeight: 500, color: COLORS.muted}}>
      {VERSION} · Android 8.0 及以上
    </div>

    <div style={{position: 'absolute', left: 88, top: 564, width: 760, display: 'flex', flexWrap: 'wrap', gap: 14}}>
      {PILLS.map((p) => (
        <Pill key={p} size={28}>
          {p}
        </Pill>
      ))}
    </div>

    <div
      style={{
        position: 'absolute',
        left: 88,
        top: 848,
        display: 'inline-flex',
        alignItems: 'center',
        padding: '12px 24px',
        borderRadius: 16,
        background: 'rgba(94, 234, 212, 0.14)',
        border: '1.5px solid rgba(94, 234, 212, 0.44)',
        fontSize: 38,
        fontWeight: 700,
        color: COLORS.accentBright,
        letterSpacing: 0.5,
        lineHeight: 1,
      }}
    >
      {URL}
    </div>
    <div style={{position: 'absolute', left: 92, top: 944, fontSize: 24, color: COLORS.muted}}>{DISCLAIMER}</div>

    <PhoneShot cx={1148} cy={532} frameW={362} />
  </Shell>
);

/** 1080x1920 — 竖版 9:16 封面 */
export const Cover9x16: React.FC = () => (
  <Shell focus="bottom">
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 108,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
        <RippleEmblem size={56} breath={0.65} />
        <div
          style={{
            fontSize: 48,
            fontWeight: 700,
            letterSpacing: 7,
            lineHeight: 1,
            color: COLORS.accentBright,
          }}
        >
          社区维护版
        </div>
      </div>
      <div style={{fontSize: 26, fontWeight: 500, letterSpacing: 3, lineHeight: 1, color: COLORS.muted}}>
        {TRIBUTE}
      </div>
    </div>

    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 244,
        textAlign: 'center',
        fontSize: 214,
        fontWeight: 800,
        lineHeight: 1,
        letterSpacing: -4,
        color: COLORS.textBright,
        textShadow: '0 10px 48px rgba(94, 234, 212, 0.24)',
      }}
    >
      O Relax
    </div>

    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 486,
        textAlign: 'center',
        fontSize: 36,
        fontWeight: 500,
        color: COLORS.muted,
      }}
    >
      {VERSION} · Android 8.0 及以上
    </div>

    <PhoneShot cx={540} cy={1044} frameW={470} />

    {/* High-contrast selling-point pills */}
    <div
      style={{
        position: 'absolute',
        left: 44,
        right: 44,
        top: 1574,
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 14,
      }}
    >
      {PILLS.map((p) => (
        <Pill key={p} size={28}>
          {p}
        </Pill>
      ))}
    </div>

    {/* Punchy URL badge + disclaimer */}
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 1692,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '12px 28px',
          borderRadius: 16,
          background: 'rgba(94, 234, 212, 0.14)',
          border: '1.5px solid rgba(94, 234, 212, 0.44)',
          fontSize: 44,
          fontWeight: 700,
          color: COLORS.accentBright,
          lineHeight: 1,
        }}
      >
        {URL}
      </div>
    </div>

    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 1806,
        textAlign: 'center',
        fontSize: 26,
        color: COLORS.muted,
        letterSpacing: 1,
      }}
    >
      {DISCLAIMER}
    </div>
  </Shell>
);

export const COVERS: Record<Ratio, {w: number; h: number; component: React.FC}> = {
  '16x9': {w: 1920, h: 1080, component: Cover16x9},
  '4x3': {w: 1440, h: 1080, component: Cover4x3},
  '9x16': {w: 1080, h: 1920, component: Cover9x16},
};
