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
  /** On-screen caption text (never mutated for TTS pronunciation hints). */
  text: string;
  /** Optional spoken text sent to TTS (e.g. to guide pronunciation while keeping caption `text`). */
  speak?: string;
  voice?: string;
  rate?: string;
  pitch?: string;
}

export interface VoWord {
  text: string;
  /** ms from the start of the line's audio */
  t0: number;
  t1: number;
}

export interface VoEntry {
  text: string;
  speak?: string;
  voice?: string;
  rate?: string;
  pitch?: string;
  durMs: number;
  words: VoWord[];
}

export type VoData = Record<string, VoEntry>;

export const LINE_DEFS: LineDef[] = linesJson as LineDef[];
export const VO: VoData = voJson as unknown as VoData;

// ---------------------------------------------------------------------------
// copy that is not spoken (structured metadata + legacy string arrays)

export type ItemIcon =
  | 'waves'
  | 'sliders'
  | 'sparkles'
  | 'shield'
  | 'devices'
  | 'orbit'
  | 'link'
  | 'headphones'
  | 'cloud';

export interface ItemMeta {
  text: string;
  tag: string;
  icon: ItemIcon;
}

export const ORIGINAL_ITEMS: ItemMeta[] = [
  {text: '自然声场景 · 音乐 · 彩色噪音', tag: '声音库', icon: 'waves'},
  {text: '多条音轨混音，定时关闭', tag: '混音器', icon: 'sliders'},
  {text: '减压小游戏 · 呼吸训练 · 异世界 3D', tag: '放松工具', icon: 'sparkles'},
];

export const CHANGE_ITEMS: ItemMeta[] = [
  {text: '新系统适配：Android 16 不再闪退', tag: '系统兼容', icon: 'shield'},
  {text: '非 ColorOS 手机也可以使用', tag: '跨设备', icon: 'devices'},
  {text: '杜比内容与异世界场景可手动开启', tag: '可选功能', icon: 'orbit'},
  {text: '关于页直达项目主页与问题反馈', tag: '社区入口', icon: 'link'},
  {text: '摘下耳机，自动暂停播放', tag: '播放体验', icon: 'headphones'},
  {text: '适配流体云等新功能', tag: '交互升级', icon: 'cloud'},
];

export const ORIGINAL: string[] = ORIGINAL_ITEMS.map((item) => item.text);
export const CHANGES: string[] = CHANGE_ITEMS.map((item) => item.text);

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
  /** optional top crop in source pixels (540x1200 space); defaults to layout phone.cropTop (40px) */
  cropTop?: number;
  /** optional bottom crop in source pixels (540x1200 space); defaults to 60px */
  cropBottom?: number;
  /** optional subtle zoom multiplier (>1 zooms in) */
  zoom?: number;
  /** optional per-piece floating context label */
  caption?: string;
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
  /** optional floating context pill label (e.g. for clip shots) */
  badge?: string;
  items?: string[];
  itemMetas?: ItemMeta[];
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
    itemMetas: ORIGINAL_ITEMS,
    vo: ['orig1', 'orig2', 'orig3'],
    lead: 12,
    gap: 8,
    tail: 12,
    minBeats: 8,
  },
  {
    id: 'clipA',
    kind: 'clip',
    badge: '场景与白噪音',
    vo: ['clipA'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 9,
    // clipA.mp4 (recorded for v140): paused listen page -> scene picker opens ->
    // scrolled to the white-noise section -> white noise starts playing (controls
    // visible, then hidden). Pieces cut the dead hold time between gestures.
    pieces: [
      {file: 'clipA.mp4', srcStart: 0.3, srcEnd: 1.1, caption: '聆听主页'},
      {file: 'clipA.mp4', srcStart: 1.35, srcEnd: 3.5, caption: '场景列表'},
      {file: 'clipA.mp4', srcStart: 3.75, srcEnd: 5.3, caption: '白噪音与彩色噪音'},
      {file: 'clipA.mp4', srcStart: 13.1, srcEnd: 16.2, caption: '即点即播'},
      {file: 'clipA.mp4', srcStart: 16.6, srcEnd: 18.4, caption: '沉浸聆听'},
    ],
  },
  {
    id: 'changes',
    kind: 'points',
    label: '维护版改进',
    items: CHANGES,
    itemMetas: CHANGE_ITEMS,
    vo: ['chg1', 'chg7', 'chg2', 'chg4', 'chg5', 'chg6'],
    lead: 10,
    gap: 6,
    tail: 10,
    minBeats: 8,
  },
  {
    id: 'clipB',
    kind: 'clip',
    badge: '多轨混音 · 定时关闭',
    vo: ['clipB'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 9,
    // clipB2.mp4 (v5 Chinese UI, 14.37s CFR 30fps): 自由组合 panel, three tracks land
    // (大海 @ 2.53s, 一群蝉鸣 @ 5.10s, 炉火 @ 7.63s), back to playing page with 30分钟 chip.
    pieces: [
      {file: 'clipB2.mp4', srcStart: 0.4, srcEnd: 1.0, caption: '混音面板'},
      {file: 'clipB2.mp4', srcStart: 2.2, srcEnd: 3.1, caption: '叠加海浪'},
      {file: 'clipB2.mp4', srcStart: 4.75, srcEnd: 5.7, caption: '叠加蝉鸣'},
      {file: 'clipB2.mp4', srcStart: 7.3, srcEnd: 10.8, caption: '叠加篝火'},
      {file: 'clipB2.mp4', srcStart: 11.75, srcEnd: 13.75, caption: '定时关闭'},
    ],
  },
  {
    id: 'clipC',
    kind: 'clip',
    badge: '关于页直达项目主页',
    vo: ['clipC'],
    lead: 8,
    gap: 0,
    tail: 0,
    minBeats: 7,
    // clipC.mp4 (recorded for v140): Settings -> About page -> the project page
    // (idk500.github.io/o-relax-maint) opens in the browser. The WebView's blank
    // launch window (source 4.07-5.23) is skipped between pieces 2 and 3.
    // Piece 3 crops top 162px (540x1200 space) to hide the AOSP WebView Browser Tester bar.
    pieces: [
      {file: 'clipC.mp4', srcStart: 0.2, srcEnd: 1.1, caption: '设置页'},
      {file: 'clipC.mp4', srcStart: 1.9, srcEnd: 3.95, caption: '关于 O Relax'},
      {file: 'clipC.mp4', srcStart: 5.55, srcEnd: 9.8, cropTop: 162, cropBottom: 64, caption: '项目主页'},
    ],
  },
  {id: 'ending', kind: 'ending', vo: ['end1', 'end2', 'end3'], lead: 14, gap: 10, tail: 26, minBeats: 10, captions: false},
];

// ---------------------------------------------------------------------------
// timeline

export interface TimedLine {
  id: string;
  /** On-screen caption text */
  text: string;
  /** Spoken text if different from `text` */
  speak?: string;
  /** absolute frame where the line's audio starts */
  start: number;
  frames: number;
  /** word boundaries relative to `start` (ms) */
  words: VoWord[];
}

export interface TimedItem {
  text: string;
  tag?: string;
  icon?: ItemIcon;
  /** frame relative to the shot start where the bullet starts to drop in */
  frame: number;
  /** linked narration line id & span (relative to shot start) for active-card highlighting */
  lineId: string;
  lineStart: number;
  lineEnd: number;
}

export interface TimedPiece {
  file: string;
  srcStartFrame: number;
  srcFrames: number;
  /** frame relative to the shot start */
  start: number;
  frames: number;
  rate: number;
  cropTop?: number;
  cropBottom?: number;
  zoom?: number;
  caption?: string;
}

export interface TimedShot {
  id: string;
  kind: ShotKind;
  label?: string;
  badge?: string;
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
      ...(p.cropTop !== undefined ? {cropTop: p.cropTop} : {}),
      ...(p.cropBottom !== undefined ? {cropBottom: p.cropBottom} : {}),
      ...(p.zoom !== undefined ? {zoom: p.zoom} : {}),
      ...(p.caption !== undefined ? {caption: p.caption} : {}),
    };
    at += f;
    return piece;
  });
}

const PUNCT = /[\s，。、；：,.;:!?！？·\-—()（）"'“”‘’]/g;
const norm = (s: string): string => s.replace(PUNCT, '').toLowerCase();

/** Exit time (ms) of `word` inside the line's audio; throws when the word is absent.
 *  Matches against timed `words` (which come from `speak ?? text`), falling back to `speak` then `text`. */
export function wordExitMs(text: string, words: VoWord[], word: string, speak?: string): number {
  const nWord = norm(word);
  if (!nWord) throw new Error(`sayAt: empty anchor word for line "${text}"`);

  // 1. Prefer exact match in the actual timed word stream (reflects `speak ?? text`)
  const joined = words.map((w) => norm(w.text)).join('');
  const joinedIdx = joined.indexOf(nWord);
  if (joinedIdx >= 0) {
    const lastChar = joinedIdx + [...nWord].length - 1;
    let cum = 0;
    for (const w of words) {
      const len = [...norm(w.text)].length;
      if (len === 0) continue;
      if (lastChar < cum + len) return w.t1;
      cum += len;
    }
  }

  // 2. Fallback: match against `speak` (if set) then display `text`
  const candidates = speak && speak !== text ? [speak, text] : [text];
  for (const src of candidates) {
    const nSrc = norm(src);
    const idx = nSrc.indexOf(nWord);
    if (idx < 0) continue;
    const lastChar = idx + [...nWord].length - 1;
    let cum = 0;
    for (const w of words) {
      const len = [...norm(w.text)].length;
      if (len === 0) continue;
      if (lastChar < cum + len) return w.t1;
      cum += len;
    }
    // Proportional fallback if `speak` substituted phonetic characters of different length
    if (words.length > 0 && [...nSrc].length > 0) {
      const frac = Math.min(1, (lastChar + 1) / [...nSrc].length);
      const wIdx = Math.min(words.length - 1, Math.floor(frac * words.length));
      return words[wIdx].t1;
    }
  }
  throw new Error(`sayAt: word "${word}" is not part of the line "${speak ?? text}"`);
}

/** Frame (in the final film) where the spoken `word` of `lineId` exits. */
export function sayAt(tl: Timeline, lineId: string, word: string): number {
  const line = tl.lines.find((l) => l.id === lineId);
  if (!line) throw new Error(`sayAt: unknown line "${lineId}"`);
  const ms = wordExitMs(line.text, line.words, word, line.speak);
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

const firstWord = (lineId: string, vo: VoData = VO): string => vo[lineId]?.words[0]?.text ?? '';

export function buildCues(vo: VoData = VO): CueDef[] {
  return [
    // scene changes: felt-piano chords instead of harsh electronic whoosh
    {sfx: 'felt', at: {kind: 'shot', shot: 'original', offset: -2}, gainDb: -8},
    {sfx: 'felt', at: {kind: 'shot', shot: 'clipA'}, gainDb: -6},
    {sfx: 'felt', at: {kind: 'shot', shot: 'changes', offset: -2}, gainDb: -8},
    {sfx: 'felt', at: {kind: 'shot', shot: 'clipB'}, gainDb: -6},
    {sfx: 'felt', at: {kind: 'shot', shot: 'clipC'}, gainDb: -7},
    {sfx: 'swell', at: {kind: 'shot', shot: 'ending', offset: -8}, gainDb: -9},
    // every bullet lands with the first spoken word of its line
    ...['orig1', 'orig2', 'orig3', 'chg1', 'chg7', 'chg2', 'chg4', 'chg5', 'chg6'].map((id) => ({
      sfx: 'chime' as const,
      at: {kind: 'say' as const, line: id, word: firstWord(id, vo)},
      gainDb: -13,
    })),
    // clipB: the three tracks land (source seconds in v5 Chinese clipB2.mp4), and the 定时 cue
    {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 2.53}, gainDb: -6},
    {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 5.1}, gainDb: -6},
    {sfx: 'pop', at: {kind: 'src', shot: 'clipB', sec: 7.63}, gainDb: -6},
    {sfx: 'chime', at: {kind: 'say', line: 'clipB', word: '定时'}, gainDb: -15},
  ];
}

export const CUES: CueDef[] = buildCues();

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
      const line: TimedLine = {
        id,
        text: entry.text,
        ...(entry.speak ? {speak: entry.speak} : {}),
        start: at,
        frames,
        words: entry.words,
      };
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
      badge: def.badge,
      start,
      dur,
      lines: timed,
      items: [],
      pieces: def.kind === 'clip' ? clipPieces(def, dur) : [],
    });
    cur += dur;
  }

  // Clamp captions to film bounds and prevent any overlap between consecutive captions
  for (let i = 0; i < captions.length; i++) {
    captions[i].start = Math.max(0, captions[i].start);
    captions[i].end = Math.min(cur, captions[i].end);
    if (i + 1 < captions.length && captions[i].end > captions[i + 1].start) {
      captions[i].end = captions[i + 1].start;
    }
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
    if (def.kind !== 'points') return;
    const metas: ItemMeta[] | undefined = def.itemMetas;
    const texts: string[] | undefined = def.items ?? metas?.map((m) => m.text);
    if (!texts) return;
    const shot = shots[i];
    shot.items = texts.map((text, k) => {
      const line = shot.lines[k];
      if (!line) throw new Error(`timeline: shot "${def.id}" has more items than narration lines`);
      const word = firstWord(line.id, vo);
      const meta = metas?.[k];
      // Bullet starts dropping in 8 frames before the first spoken word exits,
      // expressed RELATIVE TO `shot.start` (not `line.start`!).
      const frame = Math.max(0, sayAt(tl, line.id, word) - shot.start - 8);
      return {
        text,
        ...(meta ? {tag: meta.tag, icon: meta.icon} : {}),
        frame,
        lineId: line.id,
        lineStart: line.start - shot.start,
        lineEnd: line.start + line.frames - shot.start,
      };
    });
  });

  const cues = vo === VO ? CUES : buildCues(vo);
  tl.sfx = cues.map((c) => ({name: c.sfx, frame: resolveAnchor(tl, c.at), gainDb: c.gainDb ?? 0}));
  return tl;
}

export const TIMELINE: Timeline = buildTimeline();

export const shotById = (tl: Timeline, id: string): TimedShot => {
  const s = tl.shots.find((x) => x.id === id);
  if (!s) throw new Error(`shotById: unknown shot "${id}"`);
  return s;
};
