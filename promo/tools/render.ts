// Single-bundle foreground Remotion renderer for Promo (16:9), Promo9x16 (9:16), and 3 Covers.
// Bundles src/index.tsx ONCE, then renders requested targets directly via @remotion/renderer.
//
// Usage:
//   node tools/render.ts                                    # render16x9, render9x16, covers
//   node tools/render.ts --only=covers                      # Cover16x9, Cover4x3, Cover9x16
//   node tools/render.ts --only=render16x9,render9x16       # both silent H.264 MP4s (crf=15)
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(root, 'out');
mkdirSync(outDir, {recursive: true});

const browserExecutable =
  process.env.BROWSER_EXECUTABLE ??
  path.join(
    process.env.HOME ?? '',
    'Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  );

type RenderStage = 'render16x9' | 'render9x16' | 'covers';
const ALL_STAGES: RenderStage[] = ['render16x9', 'render9x16', 'covers'];

let stages: RenderStage[] = ALL_STAGES;
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--only=')) {
    const raw = arg.slice('--only='.length);
    if (raw === 'all') {
      stages = ALL_STAGES;
    } else {
      const parsed = raw.split(',').filter(Boolean) as RenderStage[];
      for (const s of parsed) {
        if (!ALL_STAGES.includes(s)) {
          throw new Error(`Invalid --only stage: "${s}" (expected render16x9|render9x16|covers|all)`);
        }
      }
      stages = parsed;
    }
  } else {
    throw new Error(`Unknown argument: ${arg}`);
  }
}

const want = (s: RenderStage) => stages.includes(s);

console.log(`bundling src/index.tsx (targets: ${stages.join(', ')})...`);
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.tsx')});

if (want('render16x9')) {
  const outPath = path.join(outDir, 'O-Relax-promo-140-silent.mp4');
  console.log(`rendering Promo (1920x1080) -> ${path.relative(root, outPath)}`);
  const composition = await selectComposition({serveUrl, id: 'Promo', browserExecutable});
  let lastPct = -10;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf: 15,
    outputLocation: outPath,
    browserExecutable,
    logLevel: 'error',
    onProgress: ({progress}) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastPct + 20 || pct === 100) {
        lastPct = pct;
        console.log(`  Promo: ${pct}%`);
      }
    },
  });
}

if (want('render9x16')) {
  const outPath = path.join(outDir, 'O-Relax-promo-140-9x16-silent.mp4');
  console.log(`rendering Promo9x16 (1080x1920) -> ${path.relative(root, outPath)}`);
  const composition = await selectComposition({serveUrl, id: 'Promo9x16', browserExecutable});
  let lastPct = -10;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    crf: 15,
    outputLocation: outPath,
    browserExecutable,
    logLevel: 'error',
    onProgress: ({progress}) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastPct + 20 || pct === 100) {
        lastPct = pct;
        console.log(`  Promo9x16: ${pct}%`);
      }
    },
  });
}

if (want('covers')) {
  for (const ratio of ['16x9', '4x3', '9x16'] as const) {
    const id = `Cover${ratio}`;
    const outPath = path.join(outDir, `cover-${ratio}.png`);
    const composition = await selectComposition({serveUrl, id, browserExecutable});
    await renderStill({
      composition,
      serveUrl,
      output: outPath,
      frame: 0,
      browserExecutable,
      logLevel: 'error',
    });
    console.log(`rendered ${id} -> ${path.relative(root, outPath)}`);
  }
}
