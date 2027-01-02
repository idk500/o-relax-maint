import React from 'react';
import {OffthreadVideo, staticFile} from 'remotion';
import {useLayout} from '../layout';
import type {TimedPiece} from '../spec';

interface ClipProps {
  /** one cut: source range + frames + derived playback rate (see spec.ts) */
  piece: TimedPiece;
}

/** A screen recording cut, cropped to the phone screen (status bar 40 px, nav bar 60 px of
 *  the 540x1200 source). Muted: the film is rendered silent and the audio is mixed separately. */
export const Clip: React.FC<ClipProps> = ({piece}) => {
  const tk = useLayout();
  const p = tk.phone;
  const k = p.screenW / p.clipW;
  return (
    <OffthreadVideo
      src={staticFile(piece.file)}
      startFrom={piece.srcStartFrame}
      playbackRate={piece.rate}
      muted
      style={{
        position: 'absolute',
        left: 0,
        top: -p.cropTop * k,
        width: p.screenW,
        height: p.clipH * k,
        objectFit: 'cover',
      }}
    />
  );
};
