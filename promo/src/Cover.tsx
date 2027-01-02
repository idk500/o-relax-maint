// Cover art for O Relax Promo v5: 16:9, 4:3, and 9:16.
// Unified serene deep-teal + luminous mint visual language, crisp phone bezel with
// clean status-bar crop, high-contrast frosted pills, and Bilibili safe-zone compliance:
// - Cover16x9 & Cover4x3 keep bottom-left >=15% (38% W x 22% H, y >= 842) 100% clear of all
//   text/pills/URL/disclaimer, and keep the bottom-right duration badge corner clear.
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {AmbientBackdrop} from './components/AmbientBackdrop';
import {RippleEmblem} from './components/Icons';
import type {SafeRect} from './layout';
import {VERSION} from './spec';
import {COLORS, FONT} from './theme';

type Ratio = '16x9' | '4x3' | '9x16';

const PILLS = ['非 ColorOS 也能用', '离线可用', '多轨混音 · 定时关闭'] as const;
const URL = 'idk500.github.io/o-relax-maint';
const DISCLAIMER = '非官方社区维护，与 oddo 无关联';
const TRIBUTE = '致敬曾经的 colorOS';

/** Exported cover content bounding boxes for automated safe-zone collision verification in qa.ts. */
export const COVER_CONTENT_BOUNDS: Record<'16x9' | '4x3', {leftColumn: SafeRect; phone: SafeRect}> = {
  '16x9': {
    leftColumn: {x: 122, y: 108, w: 1080, h: 696}, // bottom = 804 < 842 (bottom-left UI safe zone)
    phone: {x: 1317, y: 94, w: 414, h: 817}, // right = 1731 < 1740, bottom = 911 < 950
  },
  '4x3': {
    leftColumn: {x: 84, y: 96, w: 770, h: 684}, // bottom = 780 < 842 (bottom-left UI safe zone)
    phone: {x: 977, y: 152, w: 354, h: 699}, // right = 1331 < 1336, bottom = 851 < 950
  },
};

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
          border: '2px solid rgba(153, 246, 228, 0.34)',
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

/** 1920x1080 — B站 / 横版封面 (bottom-left x:0..730 y:842..1080 & bottom-right corner 100% clear) */
export const Cover16x9: React.FC = () => (
  <Shell focus="right">
    {/* Eyebrow: 社区维护版 + 致敬曾经的 colorOS directly below */}
    <div style={{position: 'absolute', left: 128, top: 108, display: 'flex', alignItems: 'center', gap: 18}}>
      <RippleEmblem size={64} breath={0.65} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
        <div
          style={{
            fontSize: 46,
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
            fontSize: 25,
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
        top: 230,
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

    {/* Version + compatibility */}
    <div
      style={{
        position: 'absolute',
        left: 130,
        top: 470,
        fontSize: 36,
        fontWeight: 500,
        color: COLORS.muted,
        letterSpacing: 1,
      }}
    >
      {VERSION} · Android 8.0 及以上
    </div>

    {/* High-contrast selling-point pills */}
    <div style={{position: 'absolute', left: 128, top: 548, width: 1080, display: 'flex', flexWrap: 'wrap', gap: 16}}>
      {PILLS.map((p) => (
        <Pill key={p} size={31}>
          {p}
        </Pill>
      ))}
    </div>

    {/* Punchy project URL badge + disclaimer (placed cleanly above y=842 bottom-left safe zone) */}
    <div
      style={{
        position: 'absolute',
        left: 128,
        top: 662,
        display: 'inline-flex',
        alignItems: 'center',
        padding: '14px 28px',
        borderRadius: 18,
        background: 'rgba(94, 234, 212, 0.14)',
        border: '1.5px solid rgba(94, 234, 212, 0.44)',
        fontSize: 44,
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
        top: 764,
        fontSize: 25,
        color: COLORS.muted,
        letterSpacing: 1,
      }}
    >
      {DISCLAIMER}
    </div>

    <PhoneShot cx={1524} cy={502} frameW={414} />
  </Shell>
);

/** 1440x1080 — 4:3 封面 (bottom-left x:0..547 y:842..1080 & bottom-right corner 100% clear) */
export const Cover4x3: React.FC = () => (
  <Shell focus="right">
    <div style={{position: 'absolute', left: 88, top: 96, display: 'flex', alignItems: 'center', gap: 16}}>
      <RippleEmblem size={58} breath={0.65} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
        <div
          style={{
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: 5,
            lineHeight: 1,
            color: COLORS.accentBright,
          }}
        >
          社区维护版
        </div>
        <div style={{fontSize: 22, fontWeight: 500, letterSpacing: 2.5, lineHeight: 1, color: COLORS.muted}}>
          {TRIBUTE}
        </div>
      </div>
    </div>

    <div
      style={{
        position: 'absolute',
        left: 84,
        top: 204,
        fontSize: 172,
        fontWeight: 800,
        lineHeight: 1,
        letterSpacing: -3,
        color: COLORS.textBright,
        textShadow: '0 10px 44px rgba(94, 234, 212, 0.24)',
      }}
    >
      O Relax
    </div>

    <div style={{position: 'absolute', left: 90, top: 400, fontSize: 30, fontWeight: 500, color: COLORS.muted}}>
      {VERSION} · Android 8.0 及以上
    </div>

    <div style={{position: 'absolute', left: 88, top: 468, width: 760, display: 'flex', flexWrap: 'wrap', gap: 14}}>
      {PILLS.map((p) => (
        <Pill key={p} size={27}>
          {p}
        </Pill>
      ))}
    </div>

    {/* URL badge + disclaimer cleanly above y=842 bottom-left safe zone */}
    <div
      style={{
        position: 'absolute',
        left: 88,
        top: 646,
        display: 'inline-flex',
        alignItems: 'center',
        padding: '12px 24px',
        borderRadius: 16,
        background: 'rgba(94, 234, 212, 0.14)',
        border: '1.5px solid rgba(94, 234, 212, 0.44)',
        fontSize: 36,
        fontWeight: 700,
        color: COLORS.accentBright,
        letterSpacing: 0.5,
        lineHeight: 1,
      }}
    >
      {URL}
    </div>
    <div style={{position: 'absolute', left: 92, top: 740, fontSize: 23, color: COLORS.muted}}>{DISCLAIMER}</div>

    <PhoneShot cx={1154} cy={502} frameW={354} />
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
        top: 100,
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
        top: 232,
        textAlign: 'center',
        fontSize: 210,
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
        top: 468,
        textAlign: 'center',
        fontSize: 36,
        fontWeight: 500,
        color: COLORS.muted,
      }}
    >
      {VERSION} · Android 8.0 及以上
    </div>

    <PhoneShot cx={540} cy={1000} frameW={454} />

    {/* High-contrast selling-point pills */}
    <div
      style={{
        position: 'absolute',
        left: 44,
        right: 44,
        top: 1506,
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

    {/* Punchy URL badge + disclaimer cleanly above portrait bottom UI/duration area */}
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 1612,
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
        top: 1712,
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
