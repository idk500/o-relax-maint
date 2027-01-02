import React from 'react';
import type {ItemIcon} from '../spec';
import {COLORS} from '../theme';

/** Fallback icon resolver when an item omits `icon`. */
export function resolveIconName(
  icon: ItemIcon | undefined,
  shotId: string,
  index: number,
): ItemIcon {
  if (icon) return icon;
  const orig: ItemIcon[] = ['waves', 'sliders', 'sparkles'];
  const chg: ItemIcon[] = ['shield', 'devices', 'orbit', 'link', 'headphones', 'cloud'];
  return shotId === 'original' ? orig[index % orig.length] : chg[index % chg.length];
}

/** Crisp minimal stroke SVG icons tailored for O Relax's dark-glass cards. */
export const FeatureIcon: React.FC<{name: ItemIcon; size: number; color?: string}> = ({
  name,
  size,
  color = COLORS.accent,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (name) {
    case 'waves':
      return (
        <svg {...common}>
          <path d="M2.5 12c2-3.2 4-3.2 6 0s4 3.2 6 0 4-3.2 6 0" />
          <path d="M4.5 7.4c1.7-2.2 3.4-2.2 5 0s3.4 2.2 5 0 3.4-2.2 5 0" opacity={0.55} />
          <path d="M4.5 16.6c1.7-2.2 3.4-2.2 5 0s3.4 2.2 5 0 3.4-2.2 5 0" opacity={0.55} />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <line x1="6" y1="4" x2="6" y2="20" opacity={0.45} />
          <line x1="12" y1="4" x2="12" y2="20" opacity={0.45} />
          <line x1="18" y1="4" x2="18" y2="20" opacity={0.45} />
          <circle cx="6" cy="9" r="2.2" fill={color} />
          <circle cx="12" cy="15" r="2.2" fill={color} />
          <circle cx="18" cy="10" r="2.2" fill={color} />
        </svg>
      );
    case 'sparkles':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7.5" opacity={0.35} />
          <circle cx="12" cy="12" r="3.6" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5.4c0 4.6-3 7.9-7 9.6-4-1.7-7-5-7-9.6V6l7-3z" />
          <path d="M8.8 12.2l2.2 2.2 4.4-4.6" />
        </svg>
      );
    case 'devices':
      return (
        <svg {...common}>
          <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.4" />
          <line x1="10.4" y1="18" x2="13.6" y2="18" />
          <path d="M9.8 10l1.6 1.6 3-3.2" />
        </svg>
      );
    case 'orbit':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="2.8" fill={color} />
          <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-24 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(24 12 12)" opacity={0.55} />
        </svg>
      );
    case 'link':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" opacity={0.75} />
          <ellipse cx="12" cy="12" rx="3.8" ry="8.5" opacity={0.5} />
          <line x1="3.8" y1="12" x2="20.2" y2="12" opacity={0.5} />
          <path d="M14.2 9.8l3.8-3.8M15 6h3v3" />
        </svg>
      );
    case 'headphones':
      return (
        <svg {...common}>
          <path d="M4.5 13.5V12a7.5 7.5 0 0 1 15 0v1.5" />
          <rect x="3.5" y="13" width="3.6" height="6" rx="1.6" />
          <rect x="16.9" y="13" width="3.6" height="6" rx="1.6" />
          <line x1="10.4" y1="13.2" x2="10.4" y2="17" />
          <line x1="13.6" y1="13.2" x2="13.6" y2="17" />
        </svg>
      );
    case 'cloud':
      return (
        <svg {...common}>
          <rect x="3.2" y="7.5" width="17.6" height="9" rx="4.5" />
          <circle cx="8" cy="12" r="1.8" fill={color} />
          <path d="M11.8 12c1-1.6 2-1.6 3 0s2 1.6 3 0" />
        </svg>
      );
  }
};

/** Refined geometric concentric ripple & acoustic wave emblem for Opening / Ending. */
export const RippleEmblem: React.FC<{size: number; breath?: number; glow?: boolean}> = ({
  size,
  breath = 0.5,
  glow = true,
}) => {
  const outerScale = 0.96 + 0.06 * breath;
  const midScale = 0.98 + 0.04 * (1 - breath);
  return (
    <div
      style={{
        width: size,
        height: size,
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        filter: glow ? 'drop-shadow(0 0 24px rgba(94, 234, 212, 0.34))' : undefined,
      }}
    >
      <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
        <defs>
          <radialGradient id="orelax-emblem-fill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(94, 234, 212, 0.28)" />
            <stop offset="65%" stopColor="rgba(94, 234, 212, 0.08)" />
            <stop offset="100%" stopColor="rgba(94, 234, 212, 0)" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="54" fill="url(#orelax-emblem-fill)" />
        <circle cx="60" cy="60" r={48 * outerScale} stroke="rgba(153, 246, 228, 0.30)" strokeWidth="1.4" />
        <circle cx="60" cy="60" r={35 * midScale} stroke="rgba(94, 234, 212, 0.54)" strokeWidth="1.8" />
        <circle cx="60" cy="60" r="21" stroke={COLORS.accentBright} strokeWidth="2.4" />
        <path
          d="M44 60c4-7 8-7 12 0s8 7 12 0 6-5 8 0"
          stroke={COLORS.textBright}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
