// Layout tokens for the promo film. Components never take size/position props:
// every number comes from here, derived from the composition size at runtime
// (useLayout()), so the same components would adapt if the canvas changed.
import {useVideoConfig} from 'remotion';

export interface Tokens {
  /** design width / height */
  w: number;
  h: number;
  /** scale relative to the 1920x1080 design */
  s: number;
  title: {size: number; y: number; subSize: number; subY: number};
  points: {
    labelX: number;
    labelY: number;
    labelSize: number;
    firstY: number;
    stepY: number;
    dotX: number;
    dotSize: number;
    textX: number;
    textSize: number;
  };
  phone: {
    cx: number;
    cy: number;
    frameW: number;
    frameH: number;
    frameR: number;
    screenW: number;
    screenH: number;
    screenR: number;
    cropTop: number;
    clipW: number;
    clipH: number;
  };
  caption: {y: number; size: number; maxWidth: number};
  ending: {
    rows: {y: number; size: number}[];
    disclaimerY: number;
    disclaimerSize: number;
  };
  guide: {margin: number; bottom: number};
}

/** Build the token set for a canvas. `s` scales the 1920x1080 design uniformly. */
export function makeTokens(w: number, h: number): Tokens {
  const s = Math.min(w / 1920, h / 1080);
  const cx = w / 2;
  return {
    w,
    h,
    s,
    title: {size: 160 * s, y: 480 * s, subSize: 40 * s, subY: 610 * s},
    points: {
      labelX: 160 * s,
      labelY: 300 * s,
      labelSize: 32 * s,
      firstY: 396 * s,
      stepY: 92 * s,
      dotX: 120 * s,
      dotSize: 10 * s,
      textX: 160 * s,
      textSize: 56 * s,
    },
    phone: {
      cx,
      cy: 512 * s,
      frameW: 470 * s,
      frameH: 928 * s,
      frameR: 48 * s,
      screenW: 442 * s,
      screenH: 900 * s,
      screenR: 36 * s,
      cropTop: 40 * s,
      clipW: 540 * s,
      clipH: 1200 * s,
    },
    caption: {y: 1032 * s, size: 36 * s, maxWidth: 1500 * s},
    ending: {
      rows: [
        {y: 470 * s, size: 48 * s},
        {y: 560 * s, size: 36 * s},
        {y: 630 * s, size: 32 * s},
        {y: 712 * s, size: 34 * s},
      ],
      disclaimerY: 1016 * s,
      disclaimerSize: 24 * s,
    },
    guide: {margin: 96 * s, bottom: 72 * s},
  };
}

export const useLayout = (): Tokens => {
  const {width, height} = useVideoConfig();
  return makeTokens(width, height);
};
