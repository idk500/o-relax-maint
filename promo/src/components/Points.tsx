import React from 'react';
import {AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import type {TimedItem} from '../spec';
import {COLORS} from '../theme';
import {FeatureIcon, resolveIconName} from './Icons';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

interface PointsProps {
  shotId: string;
  label: string;
  items: TimedItem[];
  duration: number;
  /** optional real-app screenshot shown in a phone frame (540x1200 asset in public/) */
  screenshot?: string;
}

/** Real-app still inside a sleek matte-obsidian phone frame with mint rim-light. */
const PreviewPhone: React.FC<{asset: string; duration: number}> = ({asset, duration}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const cfg = tk.points.original;
  const frameW = cfg.phoneFrameW;
  const frameH = cfg.phoneFrameH;
  const k = frameW / 470;
  const frameR = 48 * k;
  const screenW = 442 * k;
  const screenH = 900 * k;
  const screenR = 36 * k;

  // Crop Android status bar (64px) and nav bar (64px) of the 540x1200 screenshot cleanly
  const cropTop = tk.phone.cropTop;
  const cropBottom = tk.phone.cropBottom;
  const visH = tk.phone.clipH - cropTop - cropBottom;
  const imgScale = Math.max(screenW / tk.phone.clipW, screenH / visH);
  const imgW = tk.phone.clipW * imgScale;
  const imgH = tk.phone.clipH * imgScale;

  const enter = interpolate(f, [4, 24], [0, 1], {...clamp, easing: outCubic});
  const exit = interpolate(f, [duration - 10, duration], [1, 0], clamp);
  const zoom = interpolate(f, [0, Math.max(1, duration - 1)], [1, 1.025], clamp);
  const dy = 18 * tk.s * (1 - enter);

  return (
    <div
      style={{
        position: 'absolute',
        left: cfg.phoneCx - frameW / 2,
        top: cfg.phoneCy - frameH / 2 + dy,
        width: frameW,
        height: frameH,
        borderRadius: frameR,
        background: `linear-gradient(155deg, #213230 0%, ${COLORS.frame} 38%, ${COLORS.frameInner} 100%)`,
        border: `1.5px solid ${COLORS.frameRim}`,
        boxShadow:
          '0 32px 84px rgba(0, 0, 0, 0.58), 0 0 60px rgba(94, 234, 212, 0.12), inset 0 1px 0 rgba(255,255,255,0.12)',
        opacity: enter * exit,
        transform: `scale(${zoom.toFixed(4)})`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: (frameW - screenW) / 2,
          top: (frameH - screenH) / 2,
          width: screenW,
          height: screenH,
          borderRadius: screenR,
          overflow: 'hidden',
          background: '#050c0b',
        }}
      >
        <Img
          src={staticFile(asset)}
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
  );
};

/**
 * Data-driven frosted-glass feature cards:
 * - `original`: 3 serene glass cards paired with the real-app phone preview (side-by-side 16:9, stacked 9:16)
 * - `changes`: 2x3 bento grid (16:9) / 1x6 compact card stack (9:16) with per-item active highlight synced to narration
 * Every item reveals strictly on `item.frame` (relative to shot start).
 */
export const Points: React.FC<PointsProps> = ({shotId, label, items, duration, screenshot}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const isChanges = shotId === 'changes';
  const grid = isChanges ? tk.points.changes : tk.points.original;

  const headerEnter = interpolate(f, [0, 14], [0, 1], {...clamp, easing: outCubic});
  const shotExit = interpolate(f, [duration - 10, duration], [1, 0], clamp);
  const shotExitDy = -10 * tk.s * (1 - shotExit);

  // Position header directly above the card block on landscape `original` or at top for `changes` / portrait
  const headerTop = !isChanges && !tk.isPortrait ? grid.y - 78 * tk.s : tk.points.labelY;

  return (
    <AbsoluteFill style={{opacity: shotExit, transform: `translateY(${shotExitDy.toFixed(2)}px)`}}>
      {screenshot ? <PreviewPhone asset={screenshot} duration={duration} /> : null}

      {/* Section eyebrow pill + subtle count indicator */}
      <div
        style={{
          position: 'absolute',
          left: grid.x,
          top: headerTop,
          display: 'flex',
          alignItems: 'center',
          gap: 16 * tk.s,
          opacity: headerEnter,
          transform: `translateY(${(10 * tk.s * (1 - headerEnter)).toFixed(2)}px)`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10 * tk.s,
            padding: `${9 * tk.s}px ${22 * tk.s}px`,
            borderRadius: 999,
            background: COLORS.accentSoft,
            border: `1.5px solid ${COLORS.accentBorder}`,
            color: COLORS.accentBright,
            fontSize: tk.points.labelSize,
            fontWeight: 600,
            letterSpacing: 2 * tk.s,
            lineHeight: 1,
          }}
        >
          <span
            style={{
              width: 8 * tk.s,
              height: 8 * tk.s,
              borderRadius: '50%',
              background: COLORS.accent,
              boxShadow: `0 0 10px ${COLORS.accent}`,
            }}
          />
          <span>{label}</span>
        </div>
        {isChanges ? (
          <div
            style={{
              fontSize: tk.points.labelSize * 0.8,
              color: COLORS.muted,
              letterSpacing: 1.5 * tk.s,
            }}
          >
            {items.length} 项核心维护
          </div>
        ) : null}
      </div>

      {/* Cards revealed strictly one-by-one on item.frame */}
      {items.map((item, i) => {
        const col = i % grid.cols;
        const row = Math.floor(i / grid.cols);
        const x = grid.x + col * (grid.w + grid.gapX);
        const y = grid.y + row * (grid.h + grid.gapY);

        const enter = interpolate(f, [item.frame, item.frame + 18], [0, 1], {...clamp, easing: outCubic});
        const dy = 20 * tk.s * (1 - enter);
        const scale = 0.96 + 0.04 * enter;

        // Active narration glow: highlighted while this item's spoken line plays
        const nextFrame = i + 1 < items.length ? items[i + 1].frame : duration;
        const activeEnd = Math.min(nextFrame, item.lineEnd + 8);
        const active =
          interpolate(f, [item.frame, item.frame + 8], [0, 1], clamp) *
          interpolate(f, [activeEnd - 8, activeEnd + 4], [1, 0], clamp);

        const iconName = resolveIconName(item.icon, shotId, i);
        const indexStr = String(i + 1).padStart(2, '0');
        const isHorizontalCard = !isChanges || tk.isPortrait;

        if (enter <= 0.005) return null;

        return (
          <div
            key={item.lineId ?? item.text}
            style={{
              position: 'absolute',
              left: x,
              top: y + dy,
              width: grid.w,
              height: grid.h,
              borderRadius: grid.radius,
              background:
                active > 0.35
                  ? `linear-gradient(135deg, rgba(18, 68, 62, ${(0.72 + 0.16 * active).toFixed(3)}) 0%, rgba(8, 34, 32, 0.86) 100%)`
                  : `linear-gradient(135deg, rgba(10, 35, 34, 0.72) 0%, rgba(5, 21, 20, 0.76) 100%)`,
              border: `1.5px solid ${
                active > 0.35
                  ? `rgba(94, 234, 212, ${(0.22 + 0.42 * active).toFixed(3)})`
                  : COLORS.glassBorder
              }`,
              boxShadow:
                active > 0.25
                  ? `0 14px 36px rgba(0, 0, 0, 0.38), 0 0 ${(28 * active).toFixed(1)}px rgba(94, 234, 212, ${(0.18 * active).toFixed(3)})`
                  : '0 10px 26px rgba(0, 0, 0, 0.28)',
              padding: `${grid.padY}px ${grid.padX}px`,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: isHorizontalCard ? 'row' : 'column',
              alignItems: isHorizontalCard ? 'center' : 'flex-start',
              justifyContent: isHorizontalCard ? 'flex-start' : 'space-between',
              gap: isHorizontalCard ? 24 * tk.s : 14 * tk.s,
              opacity: enter,
              transform: `scale(${scale.toFixed(4)})`,
              overflow: 'hidden',
            }}
          >
            {/* Left luminous active accent bar */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 18 * tk.s,
                bottom: 18 * tk.s,
                width: 4 * tk.s,
                borderRadius: 4 * tk.s,
                background: COLORS.accent,
                opacity: 0.2 + 0.8 * active,
              }}
            />

            {isHorizontalCard ? (
              <>
                <div
                  style={{
                    width: grid.iconBox,
                    height: grid.iconBox,
                    flexShrink: 0,
                    borderRadius: 16 * tk.s,
                    background:
                      active > 0.35 ? 'rgba(94, 234, 212, 0.22)' : 'rgba(94, 234, 212, 0.11)',
                    border: `1px solid rgba(94, 234, 212, ${(0.22 + 0.32 * active).toFixed(2)})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <FeatureIcon
                    name={iconName}
                    size={grid.iconSize}
                    color={active > 0.35 ? COLORS.accentBright : COLORS.accent}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8 * tk.s,
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10 * tk.s,
                      fontSize: grid.tagSize,
                      fontWeight: 500,
                      letterSpacing: 1.2 * tk.s,
                      color: active > 0.35 ? COLORS.accentBright : COLORS.muted,
                      lineHeight: 1,
                    }}
                  >
                    <span style={{color: COLORS.accent}}>{indexStr}</span>
                    {item.tag ? <span>· {item.tag}</span> : null}
                  </div>
                  <div
                    style={{
                      fontSize: grid.textSize,
                      fontWeight: active > 0.35 ? 600 : 500,
                      lineHeight: 1.26,
                      color: active > 0.35 ? COLORS.textBright : COLORS.text,
                    }}
                  >
                    {item.text}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{display: 'flex', alignItems: 'center', gap: 14 * tk.s}}>
                    <div
                      style={{
                        width: grid.iconBox,
                        height: grid.iconBox,
                        borderRadius: 14 * tk.s,
                        background:
                          active > 0.35 ? 'rgba(94, 234, 212, 0.22)' : 'rgba(94, 234, 212, 0.11)',
                        border: `1px solid rgba(94, 234, 212, ${(0.22 + 0.34 * active).toFixed(2)})`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <FeatureIcon
                        name={iconName}
                        size={grid.iconSize}
                        color={active > 0.35 ? COLORS.accentBright : COLORS.accent}
                      />
                    </div>
                    {item.tag ? (
                      <div
                        style={{
                          padding: `${6 * tk.s}px ${14 * tk.s}px`,
                          borderRadius: 999,
                          background: 'rgba(94, 234, 212, 0.10)',
                          border: '1px solid rgba(94, 234, 212, 0.24)',
                          fontSize: grid.tagSize,
                          fontWeight: 500,
                          color: active > 0.35 ? COLORS.accentBright : COLORS.muted,
                          letterSpacing: 1 * tk.s,
                          lineHeight: 1,
                        }}
                      >
                        {item.tag}
                      </div>
                    ) : null}
                  </div>
                  <div
                    style={{
                      fontSize: grid.tagSize * 1.05,
                      fontWeight: 600,
                      color: active > 0.35 ? COLORS.accent : 'rgba(148, 178, 174, 0.5)',
                      letterSpacing: 1 * tk.s,
                    }}
                  >
                    {indexStr}
                  </div>
                </div>
                <div
                  style={{
                    fontSize: grid.textSize,
                    fontWeight: active > 0.35 ? 600 : 500,
                    lineHeight: 1.28,
                    color: active > 0.35 ? COLORS.textBright : COLORS.text,
                  }}
                >
                  {item.text}
                </div>
              </>
            )}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
