import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {AmbientBackdrop} from './components/AmbientBackdrop';
import {Captions} from './components/Captions';
import {Clip} from './components/Clip';
import {Ending} from './components/Ending';
import {Guides} from './components/Guides';
import {Opening} from './components/Opening';
import {Phone} from './components/Phone';
import {Points} from './components/Points';
import {ProgressBar} from './components/ProgressBar';
import {TIMELINE} from './spec';
import {COLORS, FONT} from './theme';

export interface PromoProps {
  /** review overlay (safe margins / caption band); off by default, never in the render */
  guides?: boolean;
}

/**
 * The whole film is a map over TIMELINE; nothing here knows a frame number.
 * Renders identically for both 16:9 (Promo) and 9:16 (Promo9x16) via useLayout().
 */
export const Promo: React.FC<PromoProps> = ({guides = false}) => {
  const tl = TIMELINE;
  return (
    <AbsoluteFill style={{backgroundColor: COLORS.bg, fontFamily: FONT}}>
      <AmbientBackdrop />
      {tl.shots.map((shot) => (
        <Sequence key={shot.id} from={shot.start} durationInFrames={shot.dur} name={shot.id}>
          {shot.kind === 'title' ? <Opening duration={shot.dur} /> : null}
          {shot.kind === 'points' ? (
            <Points
              shotId={shot.id}
              label={shot.label ?? ''}
              items={shot.items}
              duration={shot.dur}
              screenshot={shot.id === 'original' ? 'shot-listen.png' : undefined}
            />
          ) : null}
          {shot.kind === 'clip' ? (
            <Phone duration={shot.dur} badge={shot.badge} pieces={shot.pieces}>
              {shot.pieces.map((piece, i) => (
                <Sequence key={`${shot.id}-${i}`} from={piece.start} durationInFrames={piece.frames}>
                  <Clip piece={piece} />
                </Sequence>
              ))}
            </Phone>
          ) : null}
          {shot.kind === 'ending' ? <Ending duration={shot.dur} /> : null}
        </Sequence>
      ))}
      <ProgressBar shots={tl.shots} totalFrames={tl.totalFrames} />
      <Captions captions={tl.captions} />
      {guides ? <Guides /> : null}
    </AbsoluteFill>
  );
};
