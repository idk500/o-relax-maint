// Batch review stills & contact sheets for BOTH 16:9 (Promo) and 9:16 (Promo9x16):
//   node tools/stills.ts                  # renders both 16:9 and 9:16 + contact sheets
//   node tools/stills.ts --comp=16x9      # only 16:9
//   node tools/stills.ts --comp=9x16      # only 9:16
//
// Samples key frames derived from TIMELINE, including strict bullet-entry progression
// frames (pre-bullet-1, bullet-1-only, mid-way after bullet 3, and all bullets visible)
// so bullet-sync regressions can never slip through, plus clipC piece 3 (browser crop check)
// and guides overlay for both aspect ratios.
import {bundle} from '@remotion/bundler';
import {getCompositions, renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, rmSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {TIMELINE, type Timeline} from '../src/spec.ts';

interface Pick {
  tag: string;
  frame: number;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const reviewDir = path.join(root, 'review');
mkdirSync(reviewDir, {recursive: true});

const browserExecutable =
  process.env.BROWSER_EXECUTABLE ??
  path.join(
    process.env.HOME ?? '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );
const SCALE = Number(process.env.STILL_SCALE ?? 0.5);

function resolvePython(): string {
  if (process.env.PROMO_PY) return process.env.PROMO_PY;
  const venvPy = path.resolve(root, '../../orelax-maint-run6-2027-01-02/.tools/venv/bin/python');
  return existsSync(venvPy) ? venvPy : 'python3';
}

function resolveFfmpeg(): string {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const py = resolvePython();
  try {
    const out = execFileSync(py, ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'], {
      encoding: 'utf8',
    }).trim();
    if (out && existsSync(out)) return out;
  } catch {
    // fall through to PATH
  }
  return 'ffmpeg';
}

function buildPicks(tl: Timeline): Pick[] {
  const picks: Pick[] = [];
  const seen = new Set<number>();
  const add = (tag: string, rawFrame: number) => {
    const frame = Math.max(0, Math.min(tl.totalFrames - 1, Math.round(rawFrame)));
    if (seen.has(frame)) return;
    seen.add(frame);
    picks.push({tag, frame});
  };

  for (const s of tl.shots) {
    if (s.kind === 'title') {
      add('title-in', s.start + 12);
      add('title-mid', s.start + s.dur * 0.55);
      add('title-out', s.start + s.dur - 6);
    } else if (s.kind === 'points') {
      // Exact bullet-entry progression checks:
      //   1. pre1: before bullet 1 enters (0 bullets visible)
      //   2. only1: after bullet 1 settles and strictly BEFORE bullet 2 starts
      //   3. after3 (for 6-item list): bullets 1..3 visible, 4..6 NOT yet visible
      //   4. every item settled (capped strictly before next item if possible)
      //   5. all: near shot end (all bullets visible)
      if (s.items.length > 0) {
        add(`${s.id}-pre1`, s.start + Math.max(0, s.items[0].frame - 4));
      }
      if (s.items.length >= 2) {
        const only1Local = Math.min(s.items[0].frame + 22, Math.max(s.items[0].frame + 4, s.items[1].frame - 3));
        add(`${s.id}-only1`, s.start + only1Local);
      }
      if (s.items.length >= 4) {
        const after3Local = Math.min(s.items[2].frame + 22, Math.max(s.items[2].frame + 4, s.items[3].frame - 3));
        add(`${s.id}-after3`, s.start + after3Local);
      }
      s.items.forEach((item, idx) => {
        const nextFrame = s.items[idx + 1]?.frame ?? s.dur - 4;
        const settledLocal = Math.min(item.frame + 24, Math.max(item.frame + 6, nextFrame - 2));
        add(`${s.id}-item${idx + 1}`, s.start + settledLocal);
      });
      add(`${s.id}-all`, s.start + s.dur - 6);
    } else if (s.kind === 'clip') {
      s.pieces.forEach((p, idx) => {
        add(`${s.id}-p${idx + 1}-in`, s.start + p.start + 2);
        add(`${s.id}-p${idx + 1}-mid`, s.start + p.start + p.frames * 0.55);
      });
      add(`${s.id}-out`, s.start + s.dur - 3);
    } else if (s.kind === 'ending') {
      add('ending-in', s.start + 30);
      add('ending-mid', s.start + s.dur * 0.55);
      add('ending-hold', s.start + s.dur - 14);
    }
  }

  picks.sort((a, b) => a.frame - b.frame);
  return picks;
}

function stitchContactSheet(files: string[], outPath: string, cols: number, thumbW: number): void {
  if (files.length === 0) return;
  const ffmpeg = resolveFfmpeg();
  const rows = Math.ceil(files.length / cols);
  const args: string[] = ['-hide_banner', '-loglevel', 'error', '-y'];
  for (const f of files) {
    args.push('-i', f);
  }
  const inputs = files.map((_, i) => `[${i}:v]scale=${thumbW}:-1[v${i}]`).join(';');
  const concatIn = files.map((_, i) => `[v${i}]`).join('');
  const filter = `${inputs};${concatIn}concat=n=${files.length}:v=1:a=0,tile=${cols}x${rows}:padding=8:margin=8:color=0x061614[sheet]`;
  args.push('-filter_complex', filter, '-map', '[sheet]', '-frames:v', '1', outPath);
  execFileSync(ffmpeg, args, {stdio: 'inherit'});
  console.log(`contact sheet (${files.length} tiles, ${cols}x${rows}) -> ${outPath}`);
}

// Parse CLI args (--comp=16x9|9x16|both)
let compMode: '16x9' | '9x16' | 'both' = 'both';
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--comp=')) {
    const val = arg.slice('--comp='.length);
    if (val === '16x9' || val === '9x16' || val === 'both') {
      compMode = val;
    } else {
      throw new Error(`Invalid --comp value: ${val} (expected 16x9|9x16|both)`);
    }
  }
}

const tl = TIMELINE;
const picks = buildPicks(tl);

const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.tsx')});
const availableComps = new Set(
  (await getCompositions(serveUrl, {browserExecutable})).map((c) => c.id),
);

interface TargetSpec {
  key: '16x9' | '9x16';
  compId: string;
  cols: number;
  thumbW: number;
}

const targets: TargetSpec[] = [];
if (compMode === '16x9' || compMode === 'both') {
  targets.push({key: '16x9', compId: 'Promo', cols: 4, thumbW: 480});
}
if (compMode === '9x16' || compMode === 'both') {
  if (availableComps.has('Promo9x16')) {
    targets.push({key: '9x16', compId: 'Promo9x16', cols: 6, thumbW: 270});
  } else if (compMode === '9x16') {
    throw new Error('Composition "Promo9x16" is not registered in src/Root.tsx yet');
  } else {
    console.warn('warning: Promo9x16 not registered in src/Root.tsx yet; skipping 9:16 stills');
  }
}

for (const target of targets) {
  const dir = path.join(reviewDir, target.key);
  rmSync(dir, {recursive: true, force: true});
  mkdirSync(dir, {recursive: true});

  const composition = await selectComposition({serveUrl, id: target.compId, browserExecutable});
  const rendered: string[] = [];

  for (const {tag, frame} of picks) {
    const output = path.join(dir, `f${String(frame).padStart(4, '0')}-${tag}.png`);
    await renderStill({composition, serveUrl, output, frame, scale: SCALE, browserExecutable});
    rendered.push(output);
    console.log(`[${target.key}] still ${String(frame).padStart(4, ' ')} (${(frame / tl.fps).toFixed(2)}s) ${tag}`);
  }

  // Guides overlay on the changes shot (after all bullets visible) to verify safe margins + caption clearance
  const changesShot = tl.shots.find((s) => s.id === 'changes') ?? tl.shots[1];
  const guidesFrame = Math.round(changesShot.start + changesShot.dur - 20);
  const guidesComp = await selectComposition({
    serveUrl,
    id: target.compId,
    inputProps: {guides: true},
    browserExecutable,
  });
  const guidesOut = path.join(reviewDir, `guides-${target.key}-f${guidesFrame}.png`);
  await renderStill({
    composition: guidesComp,
    serveUrl,
    output: guidesOut,
    frame: guidesFrame,
    scale: SCALE,
    inputProps: {guides: true},
    browserExecutable,
  });
  console.log(`[${target.key}] guides still ${guidesFrame} -> ${guidesOut}`);

  const sheetOut = path.join(reviewDir, `contact-${target.key}.png`);
  stitchContactSheet(rendered, sheetOut, target.cols, target.thumbW);
}
