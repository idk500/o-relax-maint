// Responsive layout tokens for O Relax Promo v5 (16:9 1920x1080 & 9:16 1080x1920).
// Components never hard-code pixel positions: every metric comes from useLayout().
import {useVideoConfig} from 'remotion';

export interface CardLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  gapX: number;
  gapY: number;
  cols: number;
  radius: number;
  iconBox: number;
  iconSize: number;
  tagSize: number;
  textSize: number;
  padX: number;
  padY: number;
}

export interface Tokens {
  /** canvas width / height */
  w: number;
  h: number;
  /** true when canvas is vertical (9:16) */
  isPortrait: boolean;
  /** uniform scale relative to reference canvas (1920x1080 for landscape, 1080x1920 for portrait) */
  s: number;
  progress: {
    top: number;
    marginX: number;
    height: number;
    gap: number;
  };
  title: {
    emblemY: number;
    emblemSize: number;
    size: number;
    y: number;
    subSize: number;
    subY: number;
    tributeSize: number;
    tributeY: number;
  };
  points: {
    labelX: number;
    labelY: number;
    labelSize: number;
    /** legacy / QA-compatible bullet geometry (also accurate for vertical safe-bounds checks) */
    firstY: number;
    stepY: number;
    dotX: number;
    dotSize: number;
    textX: number;
    textSize: number;
    /** v5 frosted-glass cards for `original` (3 items + phone preview) */
    original: CardLayout & {
      phoneCx: number;
      phoneCy: number;
      phoneFrameW: number;
      phoneFrameH: number;
    };
    /** v5 frosted-glass bento grid for `changes` (2x3 on 16:9, 1x6 on 9:16) */
    changes: CardLayout;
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
    /** default top / bottom crop in 540x1200 source pixels (hides status & nav bars) */
    cropTop: number;
    cropBottom: number;
    clipW: number;
    clipH: number;
    maxZoom: number;
    badge: {
      x: number;
      y: number;
      w: number;
      align: 'left' | 'center';
      titleSize: number;
      subSize: number;
    };
  };
  caption: {
    y: number;
    size: number;
    maxWidth: number;
    padX: number;
    padY: number;
    radius: number;
  };
  ending: {
    card: {x: number; y: number; w: number; h: number; radius: number; padX: number; padY: number};
    emblemSize: number;
    rows: {y: number; size: number}[];
    disclaimerY: number;
    disclaimerSize: number;
  };
  guide: {margin: number; bottom: number};
}

/** Build responsive tokens for any canvas size (16:9 landscape or 9:16 portrait). */
export function makeTokens(w: number, h: number): Tokens {
  const isPortrait = h > w;

  if (isPortrait) {
    const s = Math.min(w / 1080, h / 1920);
    const cx = w / 2;
    const frameW = 620 * s;
    const frameH = frameW * (928 / 470); // ~1224
    const screenW = frameW * (442 / 470);
    const screenH = frameH * (900 / 928);

    const origPhoneW = 356 * s;
    const origPhoneH = origPhoneW * (928 / 470); // ~703

    return {
      w,
      h,
      isPortrait: true,
      s,
      progress: {
        top: 30 * s,
        marginX: 64 * s,
        height: 4 * s,
        gap: 8 * s,
      },
      title: {
        emblemY: 670 * s,
        emblemSize: 132 * s,
        size: 176 * s,
        y: 880 * s,
        subSize: 40 * s,
        subY: 1026 * s,
        tributeSize: 28 * s,
        tributeY: 1126 * s,
      },
      points: {
        labelX: 72 * s,
        labelY: 134 * s,
        labelSize: 28 * s,
        firstY: 332 * s,
        stepY: 204 * s,
        dotX: 96 * s,
        dotSize: 10 * s,
        textX: 132 * s,
        textSize: 36 * s,
        original: {
          x: 72 * s,
          y: 968 * s,
          w: 936 * s,
          h: 146 * s,
          gapX: 0,
          gapY: 22 * s,
          cols: 1,
          radius: 26 * s,
          iconBox: 64 * s,
          iconSize: 32 * s,
          tagSize: 22 * s,
          textSize: 34 * s,
          padX: 30 * s,
          padY: 22 * s,
          phoneCx: cx,
          phoneCy: 558 * s,
          phoneFrameW: origPhoneW,
          phoneFrameH: origPhoneH,
        },
        changes: {
          x: 72 * s,
          y: 240 * s,
          w: 936 * s,
          h: 184 * s,
          gapX: 0,
          gapY: 20 * s,
          cols: 1,
          radius: 26 * s,
          iconBox: 62 * s,
          iconSize: 30 * s,
          tagSize: 22 * s,
          textSize: 34 * s,
          padX: 30 * s,
          padY: 22 * s,
        },
      },
      phone: {
        cx,
        cy: 918 * s,
        frameW,
        frameH,
        frameR: 58 * s,
        screenW,
        screenH,
        screenR: 44 * s,
        cropTop: 64,
        cropBottom: 64,
        clipW: 540,
        clipH: 1200,
        maxZoom: 1.03,
        badge: {
          x: 72 * s,
          y: 138 * s,
          w: 936 * s,
          align: 'center',
          titleSize: 34 * s,
          subSize: 24 * s,
        },
      },
      caption: {
        y: 1696 * s,
        size: 38 * s,
        maxWidth: 920 * s,
        padX: 32 * s,
        padY: 16 * s,
        radius: 24 * s,
      },
      ending: {
        card: {
          x: 68 * s,
          y: 440 * s,
          w: 944 * s,
          h: 880 * s,
          radius: 36 * s,
          padX: 52 * s,
          padY: 64 * s,
        },
        emblemSize: 82 * s,
        rows: [
          {y: 740 * s, size: 36 * s},
          {y: 860 * s, size: 30 * s},
          {y: 1020 * s, size: 30 * s},
          {y: 1120 * s, size: 32 * s},
        ],
        disclaimerY: 1716 * s,
        disclaimerSize: 26 * s,
      },
      guide: {margin: 64 * s, bottom: 260 * s},
    };
  }

  // 16:9 Landscape (reference: 1920x1080)
  const s = Math.min(w / 1920, h / 1080);
  const cx = w / 2;
  const frameW = 434 * s;
  const frameH = frameW * (928 / 470); // ~857
  const screenW = frameW * (442 / 470);
  const screenH = frameH * (900 / 928);

  const origPhoneW = 436 * s;
  const origPhoneH = origPhoneW * (928 / 470); // ~861

  return {
    w,
    h,
    isPortrait: false,
    s,
    progress: {
      top: 18 * s,
      marginX: 112 * s,
      height: 3 * s,
      gap: 8 * s,
    },
    title: {
      emblemY: 318 * s,
      emblemSize: 112 * s,
      size: 168 * s,
      y: 486 * s,
      subSize: 38 * s,
      subY: 616 * s,
      tributeSize: 26 * s,
      tributeY: 694 * s,
    },
    points: {
      labelX: 128 * s,
      labelY: 124 * s,
      labelSize: 28 * s,
      firstY: 284 * s,
      stepY: 104 * s,
      dotX: 104 * s,
      dotSize: 10 * s,
      textX: 144 * s,
      textSize: 36 * s,
      original: {
        x: 128 * s,
        y: 268 * s,
        w: 1020 * s,
        h: 158 * s,
        gapX: 0,
        gapY: 28 * s,
        cols: 1,
        radius: 24 * s,
        iconBox: 64 * s,
        iconSize: 30 * s,
        tagSize: 22 * s,
        textSize: 38 * s,
        padX: 32 * s,
        padY: 24 * s,
        phoneCx: 1538 * s,
        phoneCy: 492 * s,
        phoneFrameW: origPhoneW,
        phoneFrameH: origPhoneH,
      },
      changes: {
        x: 128 * s,
        y: 212 * s,
        w: 816 * s,
        h: 196 * s,
        gapX: 32 * s,
        gapY: 26 * s,
        cols: 2,
        radius: 24 * s,
        iconBox: 52 * s,
        iconSize: 26 * s,
        tagSize: 21 * s,
        textSize: 34 * s,
        padX: 30 * s,
        padY: 24 * s,
      },
    },
    phone: {
      cx,
      cy: 490 * s,
      frameW,
      frameH,
      frameR: 46 * s,
      screenW,
      screenH,
      screenR: 35 * s,
      cropTop: 64,
      cropBottom: 64,
      clipW: 540,
      clipH: 1200,
      maxZoom: 1.035,
      badge: {
        x: 128 * s,
        y: 424 * s,
        w: 520 * s,
        align: 'left',
        titleSize: 34 * s,
        subSize: 23 * s,
      },
    },
    caption: {
      y: 1018 * s,
      size: 34 * s,
      maxWidth: 1480 * s,
      padX: 32 * s,
      padY: 13 * s,
      radius: 22 * s,
    },
    ending: {
      card: {
        x: 360 * s,
        y: 164 * s,
        w: 1200 * s,
        h: 696 * s,
        radius: 32 * s,
        padX: 72 * s,
        padY: 56 * s,
      },
      emblemSize: 70 * s,
      rows: [
        {y: 420 * s, size: 42 * s},
        {y: 516 * s, size: 32 * s},
        {y: 632 * s, size: 30 * s},
        {y: 710 * s, size: 32 * s},
      ],
      disclaimerY: 974 * s,
      disclaimerSize: 24 * s,
    },
    guide: {margin: 96 * s, bottom: 92 * s},
  };
}

export const useLayout = (): Tokens => {
  const {width, height} = useVideoConfig();
  return makeTokens(width, height);
};
