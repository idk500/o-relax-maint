// Cover art for the promo: 16:9, 4:3 and 9:16, all cut from one design language
// (dark teal, accent mint, the Sound mix screenshot inside the phone frame used by the film).
import React from 'react';
import {AbsoluteFill, Img, staticFile} from 'remotion';
import {VERSION} from './spec';
import {COLORS, FONT} from './theme';

type Ratio = '16x9' | '4x3' | '9x16';

const PILLS = ['Android 16 不再闪退', '离线可用', '多轨混音 · 定时关闭'];
const URL = 'idk500.github.io/o-relax-maint';
const DISCLAIMER = '非官方社区维护，与 oddo 无关联';
const TRIBUTE = '致敬曾经的 colorOS';

/** Phone mock-up showing public/cover-mixer.png (540x1200, cropped like the clips). */
const PhoneShot: React.FC<{cx: number; cy: number; frameW: number}> = ({cx, cy, frameW}) => {
  const k = frameW / 470;
  const frameH = 928 * k;
  const screenW = 442 * k;
  const screenH = 900 * k;
  const crop = screenW / 540;
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - frameW / 2,
        top: cy - frameH / 2,
        width: frameW,
        height: frameH,
        borderRadius: 48 * k,
        background: COLORS.frame,
        boxShadow: '0 30px 90px rgba(0,0,0,0.55)',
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
          background: '#000',
        }}
      >
        <Img
          src={staticFile('cover-mixer.png')}
          style={{position: 'absolute', left: 0, top: -40 * crop, width: screenW, height: 1200 * crop}}
        />
      </div>
    </div>
  );
};

const Pill: React.FC<{size: number; children: React.ReactNode}> = ({size, children}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      height: size * 2.1,
      padding: `0 ${size * 0.72}px`,
      borderRadius: size * 1.05,
      border: '1.5px solid rgba(94,234,212,0.38)',
      background: 'rgba(94,234,212,0.08)',
      color: COLORS.text,
      fontSize: size,
      lineHeight: 1,
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </div>
);

const Glow: React.FC<{cx: number; cy: number; r: number}> = ({cx, cy, r}) => (
  <>
    <div
      style={{
        position: 'absolute',
        left: cx - r,
        top: cy - r,
        width: 2 * r,
        height: 2 * r,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(94,234,212,0.16) 0%, rgba(94,234,212,0.05) 45%, rgba(1,17,16,0) 70%)',
      }}
    />
  </>
);

const Shell: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{backgroundColor: COLORS.bg, fontFamily: FONT, color: COLORS.text}}>{children}</AbsoluteFill>
);

/** 1920x1080 — B站 / 横版封面 */
export const Cover16x9: React.FC = () => (
  <Shell>
    <Glow cx={1470} cy={520} r={520} />
    <div style={{position: 'absolute', left: 140, top: 236, fontSize: 44, letterSpacing: 6, color: COLORS.accent}}>社区维护版</div>
    <div style={{position: 'absolute', left: 143, top: 292, fontSize: 24, letterSpacing: 3, color: COLORS.muted}}>{TRIBUTE}</div>
    <div style={{position: 'absolute', left: 134, top: 346, fontSize: 208, fontWeight: 700, lineHeight: 1, color: '#f4fbfa'}}>O Relax</div>
    <div style={{position: 'absolute', left: 140, top: 592, fontSize: 34, color: COLORS.muted}}>
      {VERSION} · Android 8.0 及以上
    </div>
    <div style={{position: 'absolute', left: 140, top: 676, display: 'flex', gap: 16}}>
      {PILLS.map((p) => (
        <Pill key={p} size={30}>
          {p}
        </Pill>
      ))}
    </div>
    <div style={{position: 'absolute', left: 140, top: 912, fontSize: 40, fontWeight: 600, color: COLORS.accent, letterSpacing: 1}}>{URL}</div>
    <div style={{position: 'absolute', left: 140, top: 978, fontSize: 24, color: COLORS.muted}}>{DISCLAIMER}</div>
    <PhoneShot cx={1470} cy={520} frameW={404} />
  </Shell>
);

/** 1440x1080 — 4:3 封面 */
export const Cover4x3: React.FC = () => (
  <Shell>
    <Glow cx={1120} cy={520} r={400} />
    <div style={{position: 'absolute', left: 96, top: 232, fontSize: 38, letterSpacing: 5, color: COLORS.accent}}>社区维护版</div>
    <div style={{position: 'absolute', left: 99, top: 282, fontSize: 20, letterSpacing: 2, color: COLORS.muted}}>{TRIBUTE}</div>
    <div style={{position: 'absolute', left: 92, top: 326, fontSize: 168, fontWeight: 700, lineHeight: 1, color: '#f4fbfa'}}>O Relax</div>
    <div style={{position: 'absolute', left: 96, top: 514, fontSize: 28, color: COLORS.muted}}>{VERSION} · Android 8.0+</div>
    <div style={{position: 'absolute', left: 96, top: 584, width: 620, display: 'flex', flexWrap: 'wrap', gap: 12}}>
      {PILLS.map((p) => (
        <Pill key={p} size={26}>
          {p}
        </Pill>
      ))}
    </div>
    <div style={{position: 'absolute', left: 96, top: 924, fontSize: 30, fontWeight: 600, color: COLORS.accent}}>{URL}</div>
    <div style={{position: 'absolute', left: 96, top: 976, fontSize: 22, color: COLORS.muted}}>{DISCLAIMER}</div>
    <PhoneShot cx={1136} cy={522} frameW={330} />
  </Shell>
);

/** 1080x1920 — 竖版 9:16 封面 */
export const Cover9x16: React.FC = () => (
  <Shell>
    <Glow cx={540} cy={1120} r={540} />
    <div style={{position: 'absolute', left: 0, right: 0, top: 196, textAlign: 'center', fontSize: 46, letterSpacing: 8, color: COLORS.accent}}>社区维护版</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 254, textAlign: 'center', fontSize: 24, letterSpacing: 3, color: COLORS.muted}}>{TRIBUTE}</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', fontSize: 212, fontWeight: 700, lineHeight: 1, color: '#f4fbfa'}}>O Relax</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 538, textAlign: 'center', fontSize: 34, color: COLORS.muted}}>
      {VERSION} · Android 8.0 及以上
    </div>
    <PhoneShot cx={540} cy={1140} frameW={482} />
    <div style={{position: 'absolute', left: 0, right: 0, top: 1716, textAlign: 'center', fontSize: 34, color: COLORS.text, letterSpacing: 1}}>
      Android 16 适配 · 离线可用 · 多轨混音
    </div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 1786, textAlign: 'center', fontSize: 40, fontWeight: 600, color: COLORS.accent}}>{URL}</div>
    <div style={{position: 'absolute', left: 0, right: 0, top: 1852, textAlign: 'center', fontSize: 24, color: COLORS.muted}}>
      {DISCLAIMER}
    </div>
  </Shell>
);

export const COVERS: Record<Ratio, {w: number; h: number; component: React.FC}> = {
  '16x9': {w: 1920, h: 1080, component: Cover16x9},
  '4x3': {w: 1440, h: 1080, component: Cover4x3},
  '9x16': {w: 1080, h: 1920, component: Cover9x16},
};
