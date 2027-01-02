// Automated QA gate for O Relax Promo v5:
//   node tools/qa.ts                # full gate (timeline + layout + copy + audio + video + covers)
//   node tools/qa.ts --mode=static  # pre-render checks (timeline + layout + copy only)
//   node tools/qa.ts --mode=audio   # static + build/mix.wav loudness/peak/duration/silence
//
// Exits non-zero on any failure and writes structured JSON report to build/qa-report.json.
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {BILIBILI_SAFE_ZONES, makeTokens, type SafeRect} from '../src/layout.ts';
import {CHANGES, CUES, ENDING, ORIGINAL, TIMELINE, VERSION} from '../src/spec.ts';
import {validateTimeline} from './dump_timeline.ts';

interface CheckResult {
  name: string;
  category: 'timeline' | 'layout' | 'copy' | 'audio' | 'video' | 'covers';
  ok: boolean;
  detail: string;
  metrics?: Record<string, unknown>;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const reportPath = path.join(root, 'build/qa-report.json');

type QaMode = 'static' | 'audio' | 'full';
let mode: QaMode = 'full';
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--mode=')) {
    const v = arg.slice('--mode='.length);
    if (v === 'static' || v === 'audio' || v === 'full') mode = v;
    else throw new Error(`Invalid --mode=${v} (expected static|audio|full)`);
  }
}

const results: CheckResult[] = [];
const record = (r: CheckResult) => {
  results.push(r);
  const tag = r.ok ? 'PASS' : 'FAIL';
  console.log(`[${tag}] (${r.category}) ${r.name}: ${r.detail}`);
};

function resolvePython(): string {
  if (process.env.PROMO_PY) return process.env.PROMO_PY;
  const venvPy = path.resolve(root, '../../orelax-maint-run6-2027-01-02/.tools/venv/bin/python');
  return existsSync(venvPy) ? venvPy : 'python3';
}

let cachedFfmpeg: string | null = null;
function resolveFfmpeg(): string {
  if (cachedFfmpeg) return cachedFfmpeg;
  if (process.env.FFMPEG) {
    cachedFfmpeg = process.env.FFMPEG;
    return cachedFfmpeg;
  }
  const py = resolvePython();
  try {
    const out = execFileSync(py, ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {
      encoding: 'utf8',
    }).trim();
    if (out && existsSync(out)) {
      cachedFfmpeg = out;
      return cachedFfmpeg;
    }
  } catch {
    // fallback
  }
  cachedFfmpeg = 'ffmpeg';
  return cachedFfmpeg;
}

function runFfmpegStderr(args: string[]): string {
  const res = spawnSync(resolveFfmpeg(), args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
  return (res.stderr ?? '') + '\n' + (res.stdout ?? '');
}

// ---------------------------------------------------------------------------
// 1. Timeline & bullet-sync assertions
{
  const tlErrors = validateTimeline(TIMELINE);
  record({
    name: 'timeline-assertions',
    category: 'timeline',
    ok: tlErrors.length === 0,
    detail:
      tlErrors.length === 0
        ? `${TIMELINE.totalFrames}f (${TIMELINE.durationSec.toFixed(2)}s), ${TIMELINE.shots.length} shots, ${TIMELINE.captions.length} captions, ${TIMELINE.sfx.length} cues`
        : tlErrors.join('; '),
    metrics: {
      totalFrames: TIMELINE.totalFrames,
      durationSec: TIMELINE.durationSec,
      errors: tlErrors,
    },
  });

  const tlJsonPath = path.join(root, 'build/timeline.json');
  if (existsSync(tlJsonPath)) {
    const dumped = JSON.parse(readFileSync(tlJsonPath, 'utf8')) as {totalFrames?: number; durationSec?: number};
    const match = dumped.totalFrames === TIMELINE.totalFrames;
    record({
      name: 'timeline-json-sync',
      category: 'timeline',
      ok: match,
      detail: match
        ? `build/timeline.json matches spec (${dumped.totalFrames}f)`
        : `build/timeline.json has ${dumped.totalFrames}f vs spec ${TIMELINE.totalFrames}f (re-run dump_timeline.ts)`,
    });
  } else {
    record({
      name: 'timeline-json-sync',
      category: 'timeline',
      ok: false,
      detail: 'build/timeline.json is missing (run node tools/dump_timeline.ts)',
    });
  }
}

function rectsOverlap(a: SafeRect, b: SafeRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ---------------------------------------------------------------------------
// 2. Layout collision & Bilibili safe-zone math checks (1920x1080 & 1080x1920 + covers)
for (const [label, w, h] of [
  ['16x9', 1920, 1080],
  ['9x16', 1080, 1920],
] as const) {
  const tk = makeTokens(w, h);
  const {caption, guide, phone, ending, points, safeZones} = tk;

  const issues: string[] = [];
  const isPortrait = tk.isPortrait;
  const captionHalfH = isPortrait ? caption.size * 1.25 + caption.padY : caption.size * 0.65 + caption.padY;
  const captionTop = caption.y - captionHalfH;
  const captionBottom = caption.y + captionHalfH;

  if (captionTop < 0 || captionBottom > h) {
    issues.push(`caption band [${captionTop.toFixed(1)}, ${captionBottom.toFixed(1)}] exceeds canvas height ${h}`);
  }
  if (isPortrait && captionBottom > safeZones.platformBottom.y) {
    issues.push(
      `9x16 caption bottom ${captionBottom.toFixed(1)} enters platformBottom safe zone (y >= ${safeZones.platformBottom.y})`,
    );
  }
  if (caption.maxWidth > w - guide.margin) {
    issues.push(`caption maxWidth ${caption.maxWidth.toFixed(1)} exceeds safe width ${(w - guide.margin).toFixed(1)}`);
  }

  const interactiveTR = safeZones.interactiveTopRight;

  // Original cards + embedded phone preview
  {
    const c = points.original;
    const rows = Math.ceil(ORIGINAL.length / c.cols);
    const cardsW = c.cols * c.w + Math.max(0, c.cols - 1) * c.gapX;
    const cardsH = rows * c.h + Math.max(0, rows - 1) * c.gapY;
    const cardsRect: SafeRect = {x: c.x, y: c.y, w: cardsW, h: cardsH};
    const cardsRight = c.x + cardsW;
    const cardsBottom = c.y + cardsH;
    const pLeft = c.phoneCx - c.phoneFrameW / 2;
    const pRight = c.phoneCx + c.phoneFrameW / 2;
    const pTop = c.phoneCy - c.phoneFrameH / 2;
    const pBottom = c.phoneCy + c.phoneFrameH / 2;
    const phoneRect: SafeRect = {x: pLeft, y: pTop, w: c.phoneFrameW, h: c.phoneFrameH};

    if (c.x < guide.margin * 0.5 || cardsRight > w - guide.margin * 0.5) {
      issues.push(`original cards horizontal [${c.x.toFixed(0)}, ${cardsRight.toFixed(0)}] violate safe margin`);
    }
    if (cardsBottom > captionTop - 8) {
      issues.push(`original cards bottom ${cardsBottom.toFixed(1)} overlaps captionTop ${captionTop.toFixed(1)}`);
    }
    if (pTop < 8 || pLeft < 8 || pRight > w - 8 || pBottom > captionTop - 8) {
      issues.push(`original phone [${pLeft.toFixed(0)},${pTop.toFixed(0)}..${pRight.toFixed(0)},${pBottom.toFixed(0)}] out of safe bounds`);
    }
    if (rectsOverlap(cardsRect, phoneRect)) {
      issues.push(`original cards box overlaps embedded phone preview`);
    }
    if (interactiveTR && rectsOverlap(cardsRect, interactiveTR)) {
      issues.push(`original cards overlap Bilibili interactiveTopRight safe zone`);
    }
    if (interactiveTR && rectsOverlap(phoneRect, interactiveTR)) {
      issues.push(`original phone overlaps Bilibili interactiveTopRight safe zone`);
    }
  }

  // Changes bento/card grid (6 items)
  {
    const c = points.changes;
    const rows = Math.ceil(CHANGES.length / c.cols);
    const cardsW = c.cols * c.w + Math.max(0, c.cols - 1) * c.gapX;
    const cardsH = rows * c.h + Math.max(0, rows - 1) * c.gapY;
    const cardsRect: SafeRect = {x: c.x, y: c.y, w: cardsW, h: cardsH};
    const cardsRight = c.x + cardsW;
    const cardsBottom = c.y + cardsH;
    if (c.x < guide.margin * 0.5 || cardsRight > w - guide.margin * 0.5) {
      issues.push(`changes cards horizontal [${c.x.toFixed(0)}, ${cardsRight.toFixed(0)}] violate safe margin`);
    }
    if (cardsBottom > captionTop - 8) {
      issues.push(`changes cards bottom ${cardsBottom.toFixed(1)} overlaps captionTop ${captionTop.toFixed(1)}`);
    }
    if (interactiveTR && rectsOverlap(cardsRect, interactiveTR)) {
      issues.push(`changes cards overlap Bilibili interactiveTopRight safe zone`);
    }
  }

  // Phone frame clearance (clip shots)
  const phoneTop = phone.cy - phone.frameH / 2;
  const phoneBottom = phone.cy + phone.frameH / 2;
  const phoneLeft = phone.cx - phone.frameW / 2;
  const phoneRight = phone.cx + phone.frameW / 2;
  const clipPhoneRect: SafeRect = {x: phoneLeft, y: phoneTop, w: phone.frameW, h: phone.frameH};
  if (phoneTop < 8 || phoneLeft < 8 || phoneRight > w - 8) {
    issues.push(`phone frame [${phoneLeft.toFixed(1)}, ${phoneTop.toFixed(1)}..${phoneRight.toFixed(1)}] clipped`);
  }
  if (phoneBottom > captionTop - 4) {
    issues.push(`phone bottom ${phoneBottom.toFixed(1)} overlaps captionTop ${captionTop.toFixed(1)}`);
  }
  if (interactiveTR && rectsOverlap(clipPhoneRect, interactiveTR)) {
    issues.push(`clip phone overlaps Bilibili interactiveTopRight safe zone`);
  }

  // Ending card & disclaimer clearance
  const endCardBottom = ending.card.y + ending.card.h;
  const endCardRect: SafeRect = {x: ending.card.x, y: ending.card.y, w: ending.card.w, h: ending.card.h};
  const disclaimerTop = ending.disclaimerY - ending.disclaimerSize / 2;
  const disclaimerBottom = ending.disclaimerY + ending.disclaimerSize / 2;
  if (endCardBottom > disclaimerTop - 8) {
    issues.push(`ending card bottom ${endCardBottom.toFixed(1)} overlaps disclaimer (${disclaimerTop.toFixed(1)})`);
  }
  if (disclaimerBottom > h - 8) {
    issues.push(`ending disclaimer bottom ${disclaimerBottom.toFixed(1)} exceeds canvas height ${h}`);
  }
  if (interactiveTR && rectsOverlap(endCardRect, interactiveTR)) {
    issues.push(`ending card overlaps Bilibili interactiveTopRight safe zone`);
  }

  record({
    name: `layout-collision-${label}`,
    category: 'layout',
    ok: issues.length === 0,
    detail:
      issues.length === 0
        ? `${w}x${h} safe: captionTop=${captionTop.toFixed(0)}, phoneBottom=${phoneBottom.toFixed(0)}, endCardBottom=${endCardBottom.toFixed(0)}${interactiveTR ? ', interactiveTopRight=clear' : `, abovePlatformBottom=${safeZones.platformBottom.y}`}`
        : issues.join('; '),
    metrics: {w, h, captionTop, captionBottom, phoneBottom, endCardBottom, disclaimerTop, issues},
  });
}

// 2b. Cover Bilibili safe-zone collision check (bottom-left >=15% UI + bottom-right duration)
{
  const coverSrc = readFileSync(path.join(root, 'src/Cover.tsx'), 'utf8');
  const coverIssues: string[] = [];

  const parseCoverRect = (ratio: '16x9' | '4x3', key: 'leftColumn' | 'phone'): SafeRect | null => {
    const blockRe = new RegExp(`'${ratio}':\\s*\\{[\\s\\S]*?${key}:\\s*\\{\\s*x:\\s*(\\d+),\\s*y:\\s*(\\d+),\\s*w:\\s*(\\d+),\\s*h:\\s*(\\d+)\\s*\\}`);
    const m = coverSrc.match(blockRe);
    if (!m) return null;
    return {x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4])};
  };

  for (const [ratio, zones] of [
    ['16x9', BILIBILI_SAFE_ZONES.cover16x9],
    ['4x3', BILIBILI_SAFE_ZONES.cover4x3],
  ] as const) {
    const leftCol = parseCoverRect(ratio, 'leftColumn');
    const phoneBox = parseCoverRect(ratio, 'phone');
    if (!leftCol || !phoneBox) {
      coverIssues.push(`Cover${ratio}: missing COVER_CONTENT_BOUNDS in src/Cover.tsx`);
      continue;
    }
    if (rectsOverlap(leftCol, zones.bottomLeftUi)) {
      coverIssues.push(`Cover${ratio}: leftColumn overlaps bottomLeftUi safe zone`);
    }
    if (rectsOverlap(phoneBox, zones.bottomLeftUi)) {
      coverIssues.push(`Cover${ratio}: phone overlaps bottomLeftUi safe zone`);
    }
    if (rectsOverlap(phoneBox, zones.bottomRightDuration)) {
      coverIssues.push(`Cover${ratio}: phone overlaps bottomRightDuration corner`);
    }
  }

  record({
    name: 'layout-cover-safe-zones',
    category: 'layout',
    ok: coverIssues.length === 0,
    detail:
      coverIssues.length === 0
        ? 'Cover16x9 & Cover4x3 clear bottom-left >=15% UI safe zone (y>=842) and bottom-right duration corner'
        : coverIssues.join('; '),
    metrics: {issues: coverIssues},
  });
}

// ---------------------------------------------------------------------------
// 3. Copy redline checks
{
  const copyErrors: string[] = [];
  const bannedBrand = new RegExp(`\\b${'op' + 'po'}\\b`, 'i');
  const forbiddenTerms = [
    '青松古刹',
    '实验场景',
    '调参实验室',
    '放弃更新',
    '砍掉',
    '新系统上已经打不开了',
    'Android 16 不再闪退',
    '感谢 oddo 曾经的付出',
    'RelaxMe',
  ];

  if (VERSION !== 'idk500-270102') {
    copyErrors.push(`VERSION is "${VERSION}", expected "idk500-270102"`);
  }

  for (const rel of ['src/spec.ts', 'src/lines.json', 'src/Cover.tsx']) {
    const abs = path.join(root, rel);
    if (!existsSync(abs)) {
      copyErrors.push(`missing file ${rel}`);
      continue;
    }
    const content = readFileSync(abs, 'utf8');
    if (bannedBrand.test(content)) {
      copyErrors.push(`${rel}: contains banned brand word`);
    }
    for (const term of forbiddenTerms) {
      if (content.includes(term)) {
        copyErrors.push(`${rel}: contains forbidden term "${term}"`);
      }
    }
  }

  const requiredChanges = [
    '非 ColorOS 手机不再闪退',
    '适配 Android 16 流体云与媒体卡片',
    '杜比内容与异世界场景可手动开启',
    '摘下耳机，自动暂停播放',
    '关于页直达项目主页与问题反馈',
    '60 帧轻量化 · 保留原版纯净体验',
  ];
  if (CHANGES.length !== 6) {
    copyErrors.push(`CHANGES length is ${CHANGES.length}, expected 6`);
  }
  for (const req of requiredChanges) {
    if (!CHANGES.includes(req)) {
      copyErrors.push(`CHANGES missing required item: "${req}"`);
    }
  }
  if (CHANGES.some((c) => c.includes('场景内置'))) {
    copyErrors.push('CHANGES must not contain "场景内置"');
  }

  const requiredEnding: [keyof typeof ENDING, string][] = [
    ['address', 'idk500.github.io/o-relax-maint'],
    ['feedback', 'GitHub Issues'],
    ['thanks', '向 oddo 敬礼'],
    ['invite', '欢迎在评论区留言'],
    ['disclaimer', '非官方社区维护，与 oddo 无关联'],
  ];
  for (const [k, needle] of requiredEnding) {
    if (!ENDING[k].includes(needle)) {
      copyErrors.push(`ENDING.${k} missing "${needle}"`);
    }
  }

  const coverSrc = readFileSync(path.join(root, 'src/Cover.tsx'), 'utf8');
  for (const mustHave of ['非 ColorOS 也能用', '离线可用', '致敬曾经的 colorOS', 'oddo', 'idk500.github.io/o-relax-maint']) {
    if (!coverSrc.includes(mustHave)) {
      copyErrors.push(`src/Cover.tsx missing "${mustHave}"`);
    }
  }

  const feltCount = CUES.filter((c) => c.sfx === 'felt').length;
  const swellCount = CUES.filter((c) => c.sfx === 'swell').length;
  if (feltCount < 6) {
    copyErrors.push(`CUES expected >=6 felt transitions (incl. ending Cmaj9), found ${feltCount}`);
  }
  if (swellCount > 0) {
    copyErrors.push(`CUES must not contain noisy swell transition (found ${swellCount})`);
  }

  record({
    name: 'copy-redlines',
    category: 'copy',
    ok: copyErrors.length === 0,
    detail:
      copyErrors.length === 0
        ? `all redlines passed (v=${VERSION}, oddo brand, 6 locked CHANGES, 5 ENDING lines, Cover redlines, ${feltCount} felt transitions)`
        : copyErrors.join('; '),
    metrics: {errors: copyErrors},
  });
}

// ---------------------------------------------------------------------------
// Helpers for FFmpeg audio & video probing
function parseDurationSec(stderr: string): number | null {
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function inspectAudioFile(label: string, filePath: string, expectedDurSec: number): void {
  if (!existsSync(filePath)) {
    record({
      name: `audio-${label}`,
      category: 'audio',
      ok: false,
      detail: `missing file ${path.relative(root, filePath)}`,
    });
    return;
  }

  // Pass A: loudnorm measurement + duration
  const loudOut = runFfmpegStderr([
    '-hide_banner',
    '-i',
    filePath,
    '-af',
    'loudnorm=I=-15:TP=-1.2:LRA=9:print_format=json',
    '-f',
    'null',
    '-',
  ]);
  const dur = parseDurationSec(loudOut);
  const jsonMatch = loudOut.match(/\{\s*"input_i"[\s\S]*?\}/);
  let inputI: number | null = null;
  let inputTp: number | null = null;
  let inputLra: number | null = null;
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as Record<string, string>;
      inputI = Number(parsed.input_i);
      inputTp = Number(parsed.input_tp);
      inputLra = Number(parsed.input_lra);
    } catch {
      // ignore parse failure, caught below
    }
  }

  // Pass B: volumedetect (clipping check) + silencedetect (>2.5s dead air inside body)
  const volSilOut = runFfmpegStderr([
    '-hide_banner',
    '-i',
    filePath,
    '-af',
    'volumedetect,silencedetect=noise=-50dB:d=2.5',
    '-f',
    'null',
    '-',
  ]);
  const maxVolMatch = volSilOut.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const maxVolDb = maxVolMatch ? Number(maxVolMatch[1]) : null;

  const bodyDeadAir: {start: number; end: number; dur: number}[] = [];
  const silStartRe = /silence_start:\s*(\d+(?:\.\d+)?)/g;
  const silEndRe = /silence_end:\s*(\d+(?:\.\d+)?)\s*\|\s*silence_duration:\s*(\d+(?:\.\d+)?)/g;
  const starts: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = silStartRe.exec(volSilOut)) !== null) starts.push(Number(m[1]));
  let idx = 0;
  while ((m = silEndRe.exec(volSilOut)) !== null) {
    const end = Number(m[1]);
    const sdur = Number(m[2]);
    const start = starts[idx] ?? Math.max(0, end - sdur);
    idx++;
    // Ignore intro/outro fade edges (< 1.0s at head, > dur - 1.5s at tail)
    const bodyStart = Math.max(start, 1.0);
    const bodyEnd = Math.min(end, (dur ?? expectedDurSec) - 1.5);
    if (bodyEnd - bodyStart > 2.5) {
      bodyDeadAir.push({start: bodyStart, end: bodyEnd, dur: Number((bodyEnd - bodyStart).toFixed(2))});
    }
  }

  const issues: string[] = [];
  if (inputI === null || !Number.isFinite(inputI)) {
    issues.push('failed to measure integrated LUFS');
  } else if (inputI < -16.0 || inputI > -14.0) {
    issues.push(`LUFS ${inputI.toFixed(2)} outside [-16.0, -14.0]`);
  }
  if (inputTp === null || !Number.isFinite(inputTp)) {
    issues.push('failed to measure true peak');
  } else if (inputTp > -1.0) {
    issues.push(`true peak ${inputTp.toFixed(2)} dBTP exceeds -1.0 dBTP`);
  }
  if (maxVolDb !== null && maxVolDb >= -0.05) {
    issues.push(`clipping detected (max_volume=${maxVolDb.toFixed(2)} dB)`);
  }
  if (dur === null) {
    issues.push('failed to read duration');
  } else if (Math.abs(dur - expectedDurSec) > 0.1) {
    issues.push(`duration ${dur.toFixed(3)}s differs from timeline ${expectedDurSec.toFixed(3)}s by >0.1s`);
  }
  if (bodyDeadAir.length > 0) {
    issues.push(`body silence >2.5s detected: ${JSON.stringify(bodyDeadAir)}`);
  }

  record({
    name: `audio-${label}`,
    category: 'audio',
    ok: issues.length === 0,
    detail:
      issues.length === 0
        ? `I=${inputI?.toFixed(2)} LUFS, TP=${inputTp?.toFixed(2)} dBTP, LRA=${inputLra?.toFixed(1)}, maxVol=${maxVolDb?.toFixed(1)} dB, dur=${dur?.toFixed(2)}s, deadAir=0`
        : issues.join('; '),
    metrics: {file: path.relative(root, filePath), inputI, inputTp, inputLra, maxVolDb, dur, expectedDurSec, bodyDeadAir},
  });
}

function inspectVideoFile(
  label: string,
  filePath: string,
  expectedW: number,
  expectedH: number,
  expectedFps: number,
  expectedDurSec: number,
): void {
  if (!existsSync(filePath)) {
    record({
      name: `video-${label}`,
      category: 'video',
      ok: false,
      detail: `missing file ${path.relative(root, filePath)}`,
    });
    return;
  }

  const info = runFfmpegStderr(['-hide_banner', '-i', filePath]);
  const dur = parseDurationSec(info);
  const vLine = info.split('\n').find((l) => /Stream #\d+:\d+.*Video:/.test(l)) ?? '';
  const aLine = info.split('\n').find((l) => /Stream #\d+:\d+.*Audio:/.test(l)) ?? '';

  const vCodec = vLine.match(/Video:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase() ?? '';
  const dimMatch = vLine.match(/,\s*(\d{3,4})x(\d{3,4})[\s,\[]/);
  const width = dimMatch ? Number(dimMatch[1]) : 0;
  const height = dimMatch ? Number(dimMatch[2]) : 0;
  const fpsMatch = vLine.match(/(\d+(?:\.\d+)?)\s*fps/);
  const fps = fpsMatch ? Number(fpsMatch[1]) : 0;

  const aCodec = aLine.match(/Audio:\s*([a-z0-9_]+)/i)?.[1]?.toLowerCase() ?? '';
  const aBitrateMatch = aLine.match(/(\d+)\s*kb\/s/);
  const aBitrateKbps = aBitrateMatch ? Number(aBitrateMatch[1]) : 0;

  const issues: string[] = [];
  if (vCodec !== 'h264') issues.push(`video codec "${vCodec}" !== h264`);
  if (width !== expectedW || height !== expectedH) {
    issues.push(`resolution ${width}x${height} !== ${expectedW}x${expectedH}`);
  }
  if (Math.abs(fps - expectedFps) > 0.05) issues.push(`fps ${fps} !== ${expectedFps}`);
  if (aCodec !== 'aac') issues.push(`audio codec "${aCodec}" !== aac`);
  if (aBitrateKbps < 160 || aBitrateKbps > 240) {
    issues.push(`audio bitrate ${aBitrateKbps} kb/s not ~192 kb/s`);
  }
  if (dur === null || Math.abs(dur - expectedDurSec) > 0.1) {
    issues.push(`duration ${dur?.toFixed(3) ?? 'unknown'}s differs from ${expectedDurSec.toFixed(3)}s by >0.1s`);
  }

  record({
    name: `video-${label}`,
    category: 'video',
    ok: issues.length === 0,
    detail:
      issues.length === 0
        ? `${width}x${height} @ ${fps}fps ${vCodec} + ${aCodec} ${aBitrateKbps}k, dur=${dur?.toFixed(2)}s`
        : issues.join('; '),
    metrics: {file: path.relative(root, filePath), vCodec, width, height, fps, aCodec, aBitrateKbps, dur},
  });
}

function inspectImageFile(label: string, filePath: string, expectedW: number, expectedH: number): void {
  if (!existsSync(filePath)) {
    record({
      name: `cover-${label}`,
      category: 'covers',
      ok: false,
      detail: `missing file ${path.relative(root, filePath)}`,
    });
    return;
  }
  // Parse PNG IHDR width/height directly (bytes 16..23 big-endian)
  const buf = readFileSync(filePath);
  const isPng = buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47;
  const width = isPng ? buf.readUInt32BE(16) : 0;
  const height = isPng ? buf.readUInt32BE(20) : 0;
  const ok = isPng && width === expectedW && height === expectedH;
  record({
    name: `cover-${label}`,
    category: 'covers',
    ok,
    detail: ok
      ? `${width}x${height} PNG (${(buf.length / 1024).toFixed(0)} KB)`
      : `expected ${expectedW}x${expectedH} PNG, got ${isPng ? `${width}x${height}` : 'non-PNG'}`,
    metrics: {file: path.relative(root, filePath), width, height, bytes: buf.length},
  });
}

// ---------------------------------------------------------------------------
// 4. Audio checks (audio + full modes)
if (mode === 'audio' || mode === 'full') {
  inspectAudioFile('mix-wav', path.join(root, 'build/mix.wav'), TIMELINE.durationSec);
}

// ---------------------------------------------------------------------------
// 5. Video + final muxed audio + cover checks (full mode)
if (mode === 'full') {
  const mp4_16x9 = path.join(root, 'out/O-Relax-promo-140.mp4');
  const mp4_9x16 = path.join(root, 'out/O-Relax-promo-140-9x16.mp4');

  inspectVideoFile('16x9', mp4_16x9, 1920, 1080, TIMELINE.fps, TIMELINE.durationSec);
  inspectAudioFile('mp4-16x9', mp4_16x9, TIMELINE.durationSec);

  inspectVideoFile('9x16', mp4_9x16, 1080, 1920, TIMELINE.fps, TIMELINE.durationSec);
  inspectAudioFile('mp4-9x16', mp4_9x16, TIMELINE.durationSec);

  inspectImageFile('16x9', path.join(root, 'out/cover-16x9.png'), 1920, 1080);
  inspectImageFile('4x3', path.join(root, 'out/cover-4x3.png'), 1440, 1080);
  inspectImageFile('9x16', path.join(root, 'out/cover-9x16.png'), 1080, 1920);
}

// ---------------------------------------------------------------------------
// Report output
const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.ok).length;
const report = {
  generatedAt: new Date().toISOString(),
  mode,
  ok: failed === 0,
  summary: {total: results.length, passed, failed},
  checks: results,
};

mkdirSync(path.dirname(reportPath), {recursive: true});
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

console.log(`\nQA summary (${mode}): ${passed}/${results.length} passed, ${failed} failed -> ${path.relative(root, reportPath)}`);
if (failed > 0) {
  process.exit(1);
}
