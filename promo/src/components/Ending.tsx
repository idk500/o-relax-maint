import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {useLayout} from '../layout';
import {COLORS} from '../theme';
import {ENDING} from '../spec';
import {Line} from './Line';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Address (new project site, v140), feedback channels, thanks, invite, disclaimer. */
export const Ending: React.FC<{duration: number}> = ({duration}) => {
  const f = useCurrentFrame();
  const tk = useLayout();
  const e = tk.ending;
  const opacity =
    interpolate(f, [0, 30], [0, 1], clamp) *
    interpolate(f, [duration - 30, duration], [1, 0], clamp);
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg}}>
      <Line cy={e.rows[0].y} size={e.rows[0].size} color={COLORS.accent} weight={600} opacity={opacity}>
        {ENDING.address}
      </Line>
      <Line cy={e.rows[1].y} size={e.rows[1].size} color={COLORS.text} opacity={opacity}>
        {ENDING.feedback}
      </Line>
      <Line cy={e.rows[2].y} size={e.rows[2].size} color={COLORS.muted} opacity={opacity}>
        {ENDING.thanks}
      </Line>
      <Line cy={e.rows[3].y} size={e.rows[3].size} color={COLORS.text} opacity={opacity}>
        {ENDING.invite}
      </Line>
      <Line cy={e.disclaimerY} size={e.disclaimerSize} color={COLORS.muted} opacity={opacity}>
        {ENDING.disclaimer}
      </Line>
    </AbsoluteFill>
  );
};
