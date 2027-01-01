// O Relax community build - 50 s promo. Silent by design (no OPPO audio); BGM is added at upload time.
//
// Segments (frames at 30 fps), hard cuts everywhere except the fades of the opening and ending:
//   0-90     title            90-390   original features     390-570  clip A (picker -> white noise)
//   570-930  our changes      930-1110 clip B (Pine Temple)  1110-1260 clip C (About -> project link)
//   1260-1500 ending
//
// The clips are 540x1200 screen recordings of the emulator (see README.md on how to re-record).
import React from 'react';
import {
  AbsoluteFill,
  Composition,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from 'remotion';

const FPS = 30;
const BG = '#011110';
const ACCENT = '#5eead4';
const TEXT = '#e6efee';
const MUTED = '#8fa6a3';
const FRAME = '#16211f';
const FONT = '"PingFang SC","Hiragino Sans GB","Helvetica Neue",sans-serif';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};
const outCubic = Easing.out(Easing.cubic);

// Only features that exist in the app (checked on the emulator for the landing page).
const ORIGINAL = ['自然声场景 · 音乐 · 彩色噪音', '多条音轨混音，定时关闭', '减压小游戏 · 呼吸训练 · 异世界 3D'];
const CHANGES = [
  '新系统适配：Android 16 不再闪退',
  '杜比内容与异世界场景可手动开启',
  '目录内置为底，离线也有全部场景',
  '关于页直达项目主页与问题反馈',
];

// A centred line of text: (cx, cy) is the centre, size in px.
const Line = ({cx, cy, size, colour, weight = 400, children, style}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: cy - size,
      height: size * 2,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: size,
      lineHeight: 1,
      fontWeight: weight,
      color: colour,
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {children}
  </div>
);

const Opening = () => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, 30], [0, 1], {...clamp, easing: outCubic});
  const opacity = p * interpolate(f, [75, 90], [1, 0], clamp);
  const dy = 20 * (1 - p);
  return (
    <AbsoluteFill style={{backgroundColor: BG}}>
      <Line cx={960} cy={500} size={160} colour={ACCENT} weight={600} style={{opacity, top: 500 - 160 + dy}}>
        O Relax
      </Line>
      <Line cx={960} cy={620} size={40} colour={TEXT} style={{opacity, top: 620 - 40 + dy}}>
        社区维护版 · 2.2.36-maint
      </Line>
    </AbsoluteFill>
  );
};

// Small muted label at the top left, then bullet lines that drop in one by one.
const Points = ({label, items}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{backgroundColor: BG}}>
      <div
        style={{
          position: 'absolute',
          left: 160,
          top: 300 - 16,
          height: 32,
          display: 'flex',
          alignItems: 'center',
          fontSize: 32,
          lineHeight: 1,
          letterSpacing: 4,
          color: MUTED,
          opacity: interpolate(f, [0, 15], [0, 1], clamp),
        }}
      >
        {label}
      </div>
      {items.map((text, i) => {
        const p = interpolate(f, [80 * i, 80 * i + 20], [0, 1], {...clamp, easing: outCubic});
        const dy = 24 * (1 - p);
        return (
          <React.Fragment key={text}>
            <div
              style={{
                position: 'absolute',
                left: 120,
                top: 420 + 110 * i - 5 + dy,
                width: 10,
                height: 10,
                borderRadius: 5,
                background: ACCENT,
                opacity: p,
              }}
            />
            <div
              style={{
                position: 'absolute',
                left: 160,
                top: 420 + 110 * i - 30 + dy,
                height: 60,
                display: 'flex',
                alignItems: 'center',
                fontSize: 60,
                lineHeight: 1,
                color: TEXT,
                whiteSpace: 'nowrap',
                opacity: interpolate(f, [80 * i, 80 * i + 20], [0, 1], clamp),
              }}
            >
              {text}
            </div>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};

// Phone frame centred at (960,560); a clip is a 540x1200 recording with the status bar and the
// navigation bar cropped (40 px at the top, 60 px at the bottom = 80 / 120 px of a 1080x2400 screen).
const PHONE_W = 470;
const PHONE_H = 928;
const SCREEN_W = 442;
const SCREEN_H = 900;
const CLIP_W = 540;
const CLIP_H = 1200;
const CLIP_CROP_TOP = 40;
const Phone = ({duration, children}) => {
  const f = useCurrentFrame();
  const scale = interpolate(f, [0, duration - 1], [1, 1.04]);
  return (
    <AbsoluteFill style={{backgroundColor: BG}}>
      <div
        style={{
          position: 'absolute',
          left: 960 - PHONE_W / 2,
          top: 560 - PHONE_H / 2,
          width: PHONE_W,
          height: PHONE_H,
          borderRadius: 48,
          background: FRAME,
          transform: `scale(${scale})`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: (PHONE_W - SCREEN_W) / 2,
            top: (PHONE_H - SCREEN_H) / 2,
            width: SCREEN_W,
            height: SCREEN_H,
            borderRadius: 36,
            overflow: 'hidden',
            background: '#000',
          }}
        >
          {children}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// One cut of a clip: `startFrom` is the first source frame (at 30 fps), `rate` the speed-up.
const Clip = ({clip, startFrom, rate}) => {
  const k = SCREEN_W / CLIP_W;
  return (
    <OffthreadVideo
      src={staticFile(clip)}
      startFrom={startFrom}
      playbackRate={rate}
      style={{
        position: 'absolute',
        left: 0,
        top: -CLIP_CROP_TOP * k,
        width: SCREEN_W,
        height: CLIP_H * k,
        objectFit: 'cover',
      }}
    />
  );
};

const Ending = () => {
  const f = useCurrentFrame();
  const opacity = interpolate(f, [0, 30], [0, 1], clamp) * interpolate(f, [210, 240], [1, 0], clamp);
  return (
    <AbsoluteFill style={{backgroundColor: BG}}>
      <Line cx={960} cy={470} size={48} colour={ACCENT} weight={600} style={{opacity}}>
        项目主页 idk500.github.io
      </Line>
      <Line cx={960} cy={560} size={36} colour={TEXT} style={{opacity}}>
        问题反馈 GitHub Issues · B 站搜索 idk500
      </Line>
      <Line cx={960} cy={630} size={32} colour={MUTED} style={{opacity}}>
        感谢 OPPO 曾经的付出
      </Line>
      <Line cx={960} cy={1020} size={24} colour={MUTED} style={{opacity}}>
        非官方社区维护，与 OPPO 无关联
      </Line>
    </AbsoluteFill>
  );
};

const Promo = () => (
  <AbsoluteFill style={{backgroundColor: BG, fontFamily: FONT}}>
    <Sequence from={0} durationInFrames={90}>
      <Opening />
    </Sequence>
    <Sequence from={90} durationInFrames={300}>
      <Points label="原版 O Relax" items={ORIGINAL} />
    </Sequence>
    <Sequence from={390} durationInFrames={180}>
      {/* clip A in file time: 1.5 s -> 17.1 s (paused page, picker, scroll, white noise, playing page) */}
      <Phone duration={180}>
        <Clip clip="clipA.mp4" startFrom={45} rate={2.6} />
      </Phone>
    </Sequence>
    <Sequence from={570} durationInFrames={360}>
      <Points label="维护版改进" items={CHANGES} />
    </Sequence>
    <Sequence from={930} durationInFrames={180}>
      {/* clip B in file time: 0 s -> 6 s (Pine Temple with the controls visible) */}
      <Phone duration={180}>
        <Clip clip="clipB.mp4" startFrom={0} rate={1} />
      </Phone>
    </Sequence>
    <Sequence from={1110} durationInFrames={150}>
      {/* clip C in three cuts, skipping the browser's blank launch: Settings 0.0-1.0 s,
          About page 2.0-7.6 s, the loaded project page 10.2-13.2 s */}
      <Phone duration={150}>
        <Sequence from={0} durationInFrames={15}>
          <Clip clip="clipC.mp4" startFrom={0} rate={2} />
        </Sequence>
        <Sequence from={15} durationInFrames={96}>
          <Clip clip="clipC.mp4" startFrom={60} rate={1.75} />
        </Sequence>
        <Sequence from={111} durationInFrames={39}>
          <Clip clip="clipC.mp4" startFrom={306} rate={2.31} />
        </Sequence>
      </Phone>
    </Sequence>
    <Sequence from={1260} durationInFrames={240}>
      <Ending />
    </Sequence>
  </AbsoluteFill>
);

const RemotionRoot = () => (
  <Composition id="Promo" component={Promo} durationInFrames={1500} fps={FPS} width={1920} height={1080} />
);

registerRoot(RemotionRoot);
