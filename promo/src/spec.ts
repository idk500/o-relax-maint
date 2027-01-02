// Data-driven spec for the O Relax community-build promo (v140 / 2.2.37-maint).
//
// Everything on screen is id-based and comes from this file + lines.json + the
// generated word timings (src/generated/vo.json, produced by tools/tts.py).
// No component hard-codes a frame, a duration or a sentence.
//
// Timeline rules
//   * shot length = max(minBeats, ceil((lead + lines + gaps + tail) / BEAT)) beats
//     -> derived from the *measured* narration durations, snapped to a 90 BPM grid
//        (BEAT = 20 frames at 30 fps).
//   * clip shots have no tail: pieces share the shot and play at
//     rate = srcFrames / frames (so cutting dead time in the source speeds it up).
//   * bullet reveals and sound cues anchor on the exit frame of a spoken word:
//     sayAt(lineId, word) throws when the word is not part of the line.
import linesJson from './lines.json' with {type: 'json'};
import voJson from './generated/vo.json' with {type: 'json'};

export const FPS = 30;
export const BPM = 90;
/** frames per beat: 30 * 60 / 90 = 20 */
export const BEAT = (FPS * 60) / BPM;

export const VERSION = '2.2.37-maint';
export const VERSION_CODE = 140;

// ---------------------------------------------------------------------------
// narration data

export interface LineDef {
  id: string;
  text: string;
  voice?: string;
  rate?: string;
}

export interface VoWord {
  text: string;
  /** ms from the start of the line's audio */
  t0: number;
  t1: number;
}

export interface VoEntry {
  text: string;
  voice?: string;
  rate?: string;
  durMs: number;
  words: VoWord[];
}

export type VoData = Record<string, VoEntry>;

export const LINE_DEFS: LineDef[] = linesJson;
export const VO: VoData = voJson as unknown as VoData;

// ---------------------------------------------------------------------------
// copy that is not spoken

export const ORIGINAL = ['自然声场景 · 音乐 · 彩色噪音', '多条音轨混音，定时关闭', '减压小游戏 · 呼吸训练 · 异世界 3D'];

export const CHANGES = [
  '新系统适配：Android 16 不再闪退',
  '非 ColorOS 手机也可以使用',
  '杜比内容与异世界场景可手动开启',
  '关于页直达项目主页与问题反馈',
  '摘下耳机，自动暂停播放',
  '适配流体云等新功能',
];

export const ENDING = {
  address: '项目主页 idk500.github.io/o-relax-maint',
  feedback: '问题反馈 GitHub Issues · B 站搜索 idk500',
  thanks: '感谢 oddo 曾经的付出',
  invite: '还有什么改进的想法，也可以在评论区留言',
  disclaimer: '非官方社区维护，与 oddo 无关联',
} as const;

// ---------------------------------------------------------------------------
// shots

export type ShotKind = 'title' | 'points' | 'clip' | 'ending';

export interface PieceDef {
  file: string;
  /** source seconds (30 fps file time, see the clip's contact sheet) */
  srcStart: number;
  srcEnd: number;
  /** share of the shot; defaults to srcEnd - srcStart (so rate ~= 1 by default) */
  weight?: number;
}

export interface ShotDef {
  id: string;
  kind: ShotKind;
  /** narration line ids, played in this order inside the shot */
  vo: string[];
  /** frames before the first line starts */
  lead: number;
  /** frames between consecutive lines */
  gap: number;
  /** frames after the last line ends (ignored for clip shots) */
  tail: number;
  /** lower bound, in beats */
  minBeats: number;
  /** points shots */
  label?: string;
  items?: string[];
  /** clip shots: the cuts, in order */
  pieces?: PieceDef[];
  /** captions are on for points + clip shots unless set to false */
  captions?: boolean;
}

export const SHOTS: ShotDef[] = [
  {id: 'title', kind: 'title', vo: ['title'], lead: 10, gap: 0, tail: 6, minBeats: 5, captions: false},
  {
    id: 'original',
    kind: 'points',
    label: '原版 O Relax',
    items: ORIGINAL,
    vo: ['orig1', 'orig2', 'orig3'],
    lead: 12,
    gap: 8,
    tail: 12,
    minBeats: 8,
  },
  {
    id: 'clipA',
    kind: 'clip',
    vo: ['clipA'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 9,
    // clipA.mp4 (recorded for v140): paused listen page -> scene picker opens ->
    // scrolled to the white-noise section -> white noise starts playing (controls
    // visible, then hidden). Pieces cut the dead hold time between gestures.
    pieces: [
      {file: 'clipA.mp4', srcStart: 0.3, srcEnd: 1.1}, // paused "listen summer seashore"
      {file: 'clipA.mp4', srcStart: 1.35, srcEnd: 3.5}, // scene picker slides up, holds
      {file: 'clipA.mp4', srcStart: 3.75, srcEnd: 5.3}, // scroll down to white-noise rows
      {file: 'clipA.mp4', srcStart: 13.1, srcEnd: 16.2}, // card tap -> playing page, controls on
      {file: 'clipA.mp4', srcStart: 16.6, srcEnd: 18.4}, // controls hidden, calm hold
    ],
  },
  {
    id: 'changes',
    kind: 'points',
    label: '维护版改进',
    items: CHANGES,
    vo: ['chg1', 'chg7', 'chg2', 'chg4', 'chg5', 'chg6'],
    lead: 10,
    gap: 6,
    tail: 10,
    minBeats: 8,
  },
  {
    id: 'clipB',
    kind: 'clip',
    vo: ['clipB'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 9,
    // clipB2.mp4 (recorded for v140): Sound mix panel, three tracks land, back to the
    // playing page with the 30 min chip. Pieces cut the dead hold time between taps.
    pieces: [
      {file: 'clipB2.mp4', srcStart: 2.2, srcEnd: 2.75}, // clean panel (base sound only)
      {file: 'clipB2.mp4', srcStart: 4.5, srcEnd: 5.38}, // Ocean lands
      {file: 'clipB2.mp4', srcStart: 7.55, srcEnd: 8.5}, // Cicadas lands
      {file: 'clipB2.mp4', srcStart: 10.55, srcEnd: 14.35}, // Fireplace lands, four columns hold
      {file: 'clipB2.mp4', srcStart: 15.05, srcEnd: 16.85}, // playing page: 30 min timer chip
    ],
  },
  {
    id: 'clipC',
    kind: 'clip',
    vo: ['clipC'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 7,
    // clipC.mp4 (recorded for v140): Settings -> About page -> the project page
    // (idk500.github.io/o-relax-maint) opens in the browser. The WebView's blank
    // launch window (source 4.07-5.23) is skipped between pieces 2 and 3.
    pieces: [
      {file: 'clipC.mp4', srcStart: 0.2, srcEnd: 1.1}, // Settings rows
      {file: 'clipC.mp4', srcStart: 1.9, srcEnd: 3.95}, // About page with the four rows
      {file: 'clipC.mp4', srcStart: 5.55, srcEnd: 9.8}, // project page rendered
    ],
  },
  {id: 'ending', kind: 'ending', vo: ['end1', 'end2', 'end3'], lead: 14, gap: 10, tail: 26, minBeats: 10, captions: false},
];

// ---------------------------------------------------------------------------
// timeline

export interface TimedLine {
  id: string;
  text: string;
  /** absolute frame where the line's audio starts */
  start: number;
  frames: number;
  /** word boundaries relative to `start` (ms) */
  words: VoWord[];
}

export interface TimedItem {
  text: string;
  /** frame relative to the shot start where the bullet starts to drop in */
  frame: number;
}

export interface TimedPiece {
  file: string;
  srcStartFrame: number;
  srcFrames: number;
  /** frame relative to the shot start */
  start: number;
  frames: number;
  rate: number;
}

export interface TimedShot {
  id: string;
  kind: ShotKind;
  label?: string;
  start: number;
  dur: number;
  lines: TimedLine[];
  items: TimedItem[];
  pieces: TimedPiece[];
}

export interface Caption {
  text: string;
  start: number;
  end: number;
}

export type SfxName = 'felt' | 'chime' | 'pop' | 'swell';

export interface TimedSfx {
  name: SfxName;
  frame: number;
  gainDb: number;
}

export interface Timeline {
  fps: number;
  bpm: number;
  beat: number;
  totalFrames: number;
  durationSec: number;
  shots: TimedShot[];
  lines: TimedLine[];
  captions: Caption[];
  sfx: TimedSfx[];
}

/** Split `total` frames among pieces: proportional to weight, largest-remainder rounding. */
function allocate(weights: number[], total: number): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (w / sum) * total);
  const base = raw.map((v) => Math.floor(v));
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({i, frac: v - Math.floor(v)}))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const {i} of order) {
    if (left <= 0) break;
    base[i] += 1;
    left -= 1;
  }
  return base;
}

function clipPieces(def: ShotDef, dur: number): TimedPiece[] {
  if (!def.pieces || def.pieces.length === 0) {
    throw new Error(`timeline: clip shot "${def.id}" has no pieces`);
  }
  const weights = def.pieces.map((p) => p.weight ?? p.srcEnd - p.srcStart);
  const frames = allocate(weights, dur);
  let at = 0;
  return def.pieces.map((p, i) => {
    const srcFrames = Math.round((p.srcEnd - p.srcStart) * FPS);
    const f = frames[i];
    if (f <= 0 || srcFrames <= 0) {
      throw new Error(`timeline: piece ${i} of "${def.id}" is empty (${srcFrames} src / ${f} dst frames)`);
    }
    const piece: TimedPiece = {
      file: p.file,
      srcStartFrame: Math.round(p.srcStart * FPS),
      srcFrames,
      start: at,
      frames: f,
      rate: srcFrames / f,
    };
    at += f;
    return piece;
  });
}

const PUNCT = /[\s，。、；：,.;:!?！？·\-—()（）"'“”‘’]/g;
const norm = (s: string): string => s.replace(PUNCT, '');

/** Exit time (ms) of `word` inside the line's audio; throws when the word is absent. */
export function wordExitMs(text: string, words: VoWord[], word: string): number {
  const nWord = norm(word);
  if (!nWord) throw new Error(`sayAt: empty anchor word for line "${text}"`);
  const nText = norm(text);
  const idx = nText.indexOf(nWord);
  if (idx < 0) throw new Error(`sayAt: word "${word}" is not part of the line "${text}"`);
  const lastChar = idx + [...nWord].length - 1;
  let cum = 0;
  for (const w of words) {
    const len = [...norm(w.text)].length;
    if (len === 0) continue;
    if (lastChar < cum + len) return w.t1;
    cum += len;
  }
  throw new Error(`sayAt: word "${word}" falls past the last timing of "${text}"`);
}

/** Frame (in the final film) where the spoken `word` of `lineId` exits. */
export function sayAt(tl: Timeline, lineId: string, word: string): number {
  const line = tl.lines.find((l) => l.id === lineId);
  if (!line) throw new Error(`sayAt: unknown line "${lineId}"`);
  const ms = wordExitMs(line.text, line.words, word);
  return line.start + Math.round((ms / 1000) * tl.fps);
}

// ---------------------------------------------------------------------------
// sound cues (resolved against the timeline; anchors throw when wrong)

export type Anchor =
  | {kind: 'say'; line: string; word: string}
  | {kind: 'shot'; shot: string; offset?: number}
  | {kind: 'src'; shot: string; sec: number; offset?: number};

export interface CueDef {
  sfx: SfxName;
  at: Anchor;
  gainDb?: number;
}

const firstWord = (lineId: string): string => VO[lineId]?.words[0]?.text ?? '';

export const CUES: CueDef[] = [
  // scene changes: felt-piano chords instead of the old electronic whoosh
  {sfx: 'felt', at: {kind: 'shot', shot: 'original', offset: -2}, gainDb: -8},
  {sfx: 'felt', at: {kind: 'shot', shot: 'clipA'}, gainDb: -6},
  {sfx: 'felt', at: {kind: 'shot', shot: 'changes', offset: -2}, gainDb: -8},
  {sfx: 'felt', at: {kind: 'shot', shot: 'clipB'}, gainDb: -6},
  {sfx: 'felt', at: {kind: 'shot', shot: 'clipC'}, gainDb: -7},
  {sfx: 'swell', at: {kind: 'shot', shot: 'ending', offset: -8}, gainDb: -9},
  // every bullet lands with the first spoken word of its line
  ...['orig1', 'orig2', 'orig3', 'chg1', 'chg7', 'chg2', 'chg4', 'chg5', 'chg6'].map((id) => ({
    sfx: 'chime' as const,
    at: {kind: 'say' as const, line: id, word: firstWord(id)},
    gainDb: -13,
  })),
  // clipB: the three tracks land (source seconds in clipB2.mp4), and the 定时 cue
  {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 4.84}, gainDb: -6},
  {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 7.91}, gainDb: -6},
  {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 10.91}, gainDb: -6},
  {sfx: 'chime', at: {kind: 'say', line: 'clipB', word: '定时'}, gainDb: -15},
];

export function resolveAnchor(tl: Timeline, anchor: Anchor): number {
  if (anchor.kind === 'say') return sayAt(tl, anchor.line, anchor.word);
  const shot = tl.shots.find((s) => s.id === anchor.shot);
  if (!shot) throw new Error(`anchor: unknown shot "${anchor.shot}"`);
  if (anchor.kind === 'shot') return shot.start + (anchor.offset ?? 0);
  const sec = anchor.sec;
  for (const p of shot.pieces) {
    const from = p.srcStartFrame / tl.fps;
    const to = from + p.srcFrames / tl.fps;
    if (sec >= from && sec < to) {
      const local = Math.round(((sec - from) * tl.fps) / p.rate);
      return shot.start + p.start + Math.max(0, Math.min(p.frames - 1, local)) + (anchor.offset ?? 0);
    }
  }
  throw new Error(`anchor: source t=${sec}s of shot "${anchor.shot}" is not covered by any piece`);
}

export function buildTimeline(vo: VoData = VO): Timeline {
  const shots: TimedShot[] = [];
  const allLines: TimedLine[] = [];
  const captions: Caption[] = [];
  let cur = 0;

  for (const def of SHOTS) {
    const start = cur;
    let t = def.lead;
    const timed: TimedLine[] = [];
    def.vo.forEach((id, i) => {
      const entry = vo[id];
      if (!entry) throw new Error(`timeline: no narration timing for "${id}" (run tools/tts.py)`);
      const frames = Math.max(1, Math.round((entry.durMs / 1000) * FPS));
      const at = start + t;
      const line: TimedLine = {id, text: entry.text, start: at, frames, words: entry.words};
      timed.push(line);
      allLines.push(line);
      if (def.captions !== false) {
        captions.push({text: entry.text, start: at - 2, end: at + frames + 8});
      }
      t += frames + (i < def.vo.length - 1 ? def.gap : 0);
    });
    const need = def.kind === 'clip' ? t : t + def.tail;
    const beats = Math.max(def.minBeats, Math.ceil(need / BEAT));
    const dur = beats * BEAT;
    shots.push({
      id: def.id,
      kind: def.kind,
      label: def.label,
      start,
      dur,
      lines: timed,
      items: [],
      pieces: def.kind === 'clip' ? clipPieces(def, dur) : [],
    });
    cur += dur;
  }

  const tl: Timeline = {
    fps: FPS,
    bpm: BPM,
    beat: BEAT,
    totalFrames: cur,
    durationSec: cur / FPS,
    shots,
    lines: allLines,
    captions,
    sfx: [],
  };

  // second pass: anchors (bullet reveals + sound cues) need the finished timeline
  SHOTS.forEach((def, i) => {
    if (def.kind !== 'points' || !def.items) return;
    const shot = shots[i];
    shot.items = def.items.map((text, k) => {
      const line = shot.lines[k];
      if (!line) throw new Error(`timeline: shot "${def.id}" has more items than narration lines`);
      const word = firstWord(line.id);
      // the bullet starts dropping in just before the first word has left the mouth
      return {text, frame: sayAt(tl, line.id, word) - line.start - 8};
    });
  });

  tl.sfx = CUES.map((c) => ({name: c.sfx, frame: resolveAnchor(tl, c.at), gainDb: c.gainDb ?? 0}));
  return tl;
}

export const TIMELINE: Timeline = buildTimeline();

export const shotById = (tl: Timeline, id: string): TimedShot => {
  const s = tl.shots.find((x) => x.id === id);
  if (!s) throw new Error(`shotById: unknown shot "${id}"`);
  return s;
};
