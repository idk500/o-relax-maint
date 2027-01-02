// Responsive layout tokens for O Relax Promo v5 (16:9 1920x1080 & 9:16 1080x1920).
// Components never hard-code pixel positions: every metric comes from useLayout().
// Includes Bilibili safe-zone contracts adapted from fairy-video-kit + locked v5 specs.
import {useVideoConfig} from 'remotion';

export interface SafeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bilibili safe-zone constants (adapted from fairy-video-kit + locked O Relax v5 spec):
 * - Video 16:9: fixed top-right interactive component safe zone (no extra transition padding),
 *   plus bottom 120px player control bar reference.
 * - Video 9:16: bottom 220px platform UI / gesture forbidden zone (y: 1700..1920).
 * - Covers 16:9 & 4:3: bottom-left >=15% UI safe zone (38% width x 22% height) 100% clear of
 *   text/pills/URL/disclaimer, plus bottom-right duration badge corner kept clear.
 */
export const BILIBILI_SAFE_ZONES = {
  video16x9: {
    interactiveTopRight: {x: 1360, y: 44, w: 500, h: 140} as SafeRect,
    playerBarBottom: {x: 0, y: 960, w: 1920, h: 120} as SafeRect,
  },
  video9x16: {
    platformBottom: {x: 0, y: 1700, w: 1080, h: 220} as SafeRect,
  },
  cover16x9: {
    bottomLeftUi: {x: 0, y: 842, w: 730, h: 238} as SafeRect,
    bottomRightDuration: {x: 1740, y: 950, w: 180, h: 130} as SafeRect,
  },
  cover4x3: {
    bottomLeftUi: {x: 0, y: 842, w: 547, h: 238} as SafeRect,
    bottomRightDuration: {x: 1336, y: 950, w: 104, h: 130} as SafeRect,
  },
} as const;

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
  /** scaled Bilibili interactive / platform UI safe zones for Guides & QA */
  safeZones: {
    interactiveTopRight: SafeRect | null;
    platformBottom: SafeRect;
  };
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

const scaleRect = (r: SafeRect, s: number): SafeRect => ({
  x: r.x * s,
  y: r.y * s,
  w: r.w * s,
  h: r.h * s,
});

/** Build responsive tokens for any canvas size (16:9 landscape or 9:16 portrait). */
export function makeTokens(w: number, h: number): Tokens {
  const isPortrait = h > w;

  if (isPortrait) {
    const s = Math.min(w / 1080, h / 1920);
    const cx = w / 2;
    const frameW = 588 * s;
    const frameH = frameW * (928 / 470); // ~1161
    const screenW = frameW * (442 / 470);
    const screenH = frameH * (900 / 928);

    const origPhoneW = 340 * s;
    const origPhoneH = origPhoneW * (928 / 470); // ~671

    return {
      w,
      h,
      isPortrait: true,
      s,
      safeZones: {
        interactiveTopRight: null,
        platformBottom: scaleRect(BILIBILI_SAFE_ZONES.video9x16.platformBottom, s),
      },
      progress: {
        top: 30 * s,
        marginX: 64 * s,
        height: 4 * s,
        gap: 8 * s,
      },
      title: {
        emblemY: 640 * s,
        emblemSize: 132 * s,
        size: 176 * s,
        y: 850 * s,
        subSize: 40 * s,
        subY: 996 * s,
        tributeSize: 28 * s,
        tributeY: 1096 * s,
      },
      points: {
        labelX: 72 * s,
        labelY: 126 * s,
        labelSize: 28 * s,
        firstY: 318 * s,
        stepY: 198 * s,
        dotX: 96 * s,
        dotSize: 10 * s,
        textX: 132 * s,
        textSize: 36 * s,
        original: {
          x: 72 * s,
          y: 924 * s,
          w: 936 * s,
          h: 142 * s,
          gapX: 0,
          gapY: 20 * s,
          cols: 1,
          radius: 26 * s,
          iconBox: 62 * s,
          iconSize: 30 * s,
          tagSize: 22 * s,
          textSize: 34 * s,
          padX: 30 * s,
          padY: 20 * s,
          phoneCx: cx,
          phoneCy: 534 * s,
          phoneFrameW: origPhoneW,
          phoneFrameH: origPhoneH,
        },
        changes: {
          x: 72 * s,
          y: 228 * s,
          w: 936 * s,
          h: 180 * s,
          gapX: 0,
          gapY: 18 * s,
          cols: 1,
          radius: 26 * s,
          iconBox: 60 * s,
          iconSize: 30 * s,
          tagSize: 22 * s,
          textSize: 34 * s,
          padX: 30 * s,
          padY: 20 * s,
        },
      },
      phone: {
        cx,
        cy: 890 * s,
        frameW,
        frameH,
        frameR: 56 * s,
        screenW,
        screenH,
        screenR: 42 * s,
        cropTop: 64,
        cropBottom: 64,
        clipW: 540,
        clipH: 1200,
        maxZoom: 1.03,
        badge: {
          x: 72 * s,
          y: 128 * s,
          w: 936 * s,
          align: 'center',
          titleSize: 34 * s,
          subSize: 24 * s,
        },
      },
      // Captions stay cleanly above fairy-video-kit's 220px portrait platform UI zone (y < 1700)
      caption: {
        y: 1618 * s,
        size: 38 * s,
        maxWidth: 920 * s,
        padX: 32 * s,
        padY: 14 * s,
        radius: 24 * s,
      },
      ending: {
        card: {
          x: 68 * s,
          y: 410 * s,
          w: 944 * s,
          h: 880 * s,
          radius: 36 * s,
          padX: 52 * s,
          padY: 64 * s,
        },
        emblemSize: 82 * s,
        rows: [
          {y: 710 * s, size: 36 * s},
          {y: 830 * s, size: 30 * s},
          {y: 990 * s, size: 30 * s},
          {y: 1090 * s, size: 32 * s},
        ],
        disclaimerY: 1640 * s,
        disclaimerSize: 26 * s,
      },
      guide: {margin: 64 * s, bottom: 220 * s},
    };
  }

  // 16:9 Landscape (reference: 1920x1080)
  // Every shot clears BILIBILI_SAFE_ZONES.video16x9.interactiveTopRight (x: 1360..1860, y: 44..184)
  const s = Math.min(w / 1920, h / 1080);
  const cx = w / 2;
  const frameW = 434 * s;
  const frameH = frameW * (928 / 470); // ~857
  const screenW = frameW * (442 / 470);
  const screenH = frameH * (900 / 928);

  // Original shot phone sits cleanly below y=184 interactive top-right zone (y: 205..923)
  const origPhoneW = 364 * s;
  const origPhoneH = origPhoneW * (928 / 470); // ~719

  return {
    w,
    h,
    isPortrait: false,
    s,
    safeZones: {
      interactiveTopRight: scaleRect(BILIBILI_SAFE_ZONES.video16x9.interactiveTopRight, s),
      platformBottom: scaleRect(BILIBILI_SAFE_ZONES.video16x9.playerBarBottom, s),
    },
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
        phoneCy: 564 * s,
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
    // Ending card starts at y=196 (> 184), clearing the top-right interactive zone completely
    ending: {
      card: {
        x: 360 * s,
        y: 196 * s,
        w: 1200 * s,
        h: 664 * s,
        radius: 32 * s,
        padX: 72 * s,
        padY: 50 * s,
      },
      emblemSize: 66 * s,
      rows: [
        {y: 432 * s, size: 42 * s},
        {y: 524 * s, size: 32 * s},
        {y: 636 * s, size: 30 * s},
        {y: 712 * s, size: 32 * s},
      ],
      disclaimerY: 974 * s,
      disclaimerSize: 24 * s,
    },
    guide: {margin: 96 * s, bottom: 120 * s},
  };
}

export const useLayout = (): Tokens => {
  const {width, height} = useVideoConfig();
  return makeTokens(width, height);
};
