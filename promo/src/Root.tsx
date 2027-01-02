import React from 'react';
import {Composition} from 'remotion';
import {COVERS} from './Cover';
import {Promo} from './Promo';
import {FPS, TIMELINE} from './spec';

export const RemotionRoot: React.FC = () => (
  <>
    {/* Both 16:9 and 9:16 share the exact same TIMELINE and Promo component via useLayout(). */}
    <Composition
      id="Promo"
      component={Promo}
      durationInFrames={TIMELINE.totalFrames}
      fps={FPS}
      width={1920}
      height={1080}
      defaultProps={{guides: false}}
    />
    <Composition
      id="Promo9x16"
      component={Promo}
      durationInFrames={TIMELINE.totalFrames}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={{guides: false}}
    />
    <Composition
      id="Cover16x9"
      component={COVERS['16x9'].component}
      durationInFrames={1}
      fps={FPS}
      width={COVERS['16x9'].w}
      height={COVERS['16x9'].h}
    />
    <Composition
      id="Cover4x3"
      component={COVERS['4x3'].component}
      durationInFrames={1}
      fps={FPS}
      width={COVERS['4x3'].w}
      height={COVERS['4x3'].h}
    />
    <Composition
      id="Cover9x16"
      component={COVERS['9x16'].component}
      durationInFrames={1}
      fps={FPS}
      width={COVERS['9x16'].w}
      height={COVERS['9x16'].h}
    />
  </>
);
