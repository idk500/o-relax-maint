// Batch review stills at half resolution: bundles once, renders every pick with renderStill.
//   node tools/stills.ts            (writes review/f<frame>-<shot>.png + guides-<shot>.png)
// Picks are derived from the timeline: one per beat of every shot plus the first/last frames
// of each clip cut. The guides overlay is only ever rendered here (inputProps.guides=true).
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {TIMELINE} from '../src/spec.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(root, 'review');
mkdirSync(outDir, {recursive: true});

const browserExecutable =
  process.env.BROWSER_EXECUTABLE ??
  path.join(
    process.env.HOME ?? '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );
const SCALE = Number(process.env.STILL_SCALE ?? 0.5);

const tl = TIMELINE;
const picks: {shot: string; frame: number}[] = [];
for (const s of tl.shots) {
  const at = (f: number) => picks.push({shot: s.id, frame: Math.max(0, Math.min(tl.totalFrames - 1, Math.round(f)))});
  if (s.kind === 'title') {
    at(s.start + 10);
    at(s.start + s.dur * 0.55);
    at(s.start + s.dur - 8);
  } else if (s.kind === 'points') {
    at(s.start + 8);
    for (const item of s.items) at(s.start + item.frame + 24);
    at(s.start + s.dur - 4);
  } else if (s.kind === 'clip') {
    for (const p of s.pieces) {
      at(s.start + p.start + 1);
      at(s.start + p.start + p.frames * 0.6);
    }
    at(s.start + s.dur - 2);
  } else if (s.kind === 'ending') {
    at(s.start + 34);
    at(s.start + s.dur - 40);
    at(s.start + s.dur - 12);
  }
}
// a few exact cuts: where clipB lands each track and where it returns to the player
const clipB = tl.shots.find((s) => s.id === 'clipB');
if (clipB) {
  for (const p of clipB.pieces) picks.push({shot: 'clipB-cut', frame: clipB.start + p.start});
}

const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.tsx')});
const composition = await selectComposition({serveUrl, id: 'Promo', browserExecutable});

for (const {shot, frame} of picks) {
  const output = path.join(outDir, `f${String(frame).padStart(4, '0')}-${shot}.png`);
  await renderStill({composition, serveUrl, output, frame, scale: SCALE, browserExecutable});
  console.log(`still ${frame} (${(frame / tl.fps).toFixed(2)}s) ${shot}`);
}

// guides overlay: one shot with the safe-margin / caption-band overlay (never part of the film)
{
  const frame = Math.round(tl.shots[1].start + 60);
  const guidesComp = await selectComposition({serveUrl, id: 'Promo', inputProps: {guides: true}, browserExecutable});
  const output = path.join(outDir, `guides-f${frame}.png`);
  await renderStill({
    composition: guidesComp,
    serveUrl,
    output,
    frame,
    scale: SCALE,
    inputProps: {guides: true},
    browserExecutable,
  });
  console.log(`still ${frame} (guides)`);
}
