import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';
import {VERSION} from '../spec';
import {Line} from './Line';

const outCubic = Easing.out(Easing.cubic);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 0-90 style title: "O Relax" rises in and fades out; subtitle carries the version. */
export const Opening: React.FC<{duration: number}> = ({duration}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const p = interpolate(f, [0, 30], [0, 1], {...clamp, easing: outCubic});
  const opacity = p * interpolate(f, [duration - 15, duration], [1, 0], clamp);
  const dy = 20 * tk.s * (1 - p);
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      <Line cy={tk.title.y} size={tk.title.size} color={COLORS.accent} weight={600} opacity={opacity} dy={dy}>
        O Relax
      </Line>
      <Line cy={tk.title.subY} size={tk.title.subSize} color={COLORS.text} opacity={opacity} dy={dy}>
        社区维护版 · {VERSION}
      </Line>
    </AbsoluteFill>
  );
};
