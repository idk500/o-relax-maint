// Exports the timeline (single source: src/spec.ts) for the audio tools and prints a summary.
//   node tools/dump_timeline.ts
// Fails loudly when the data does not add up:
//   - shot contiguity & duration vs totalFrames
//   - clip pieces cover shot duration, non-negative source start, positive rate in [0.4, 3.0]
//   - narration lines fit strictly inside their shot
//   - points bullets: strictly increasing item.frame & within [-12, +12]f of first-word exit
//   - captions: strictly non-overlapping & within film bounds
//   - sound cues: within [0, totalFrames)
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHOTS, TIMELINE, type Timeline} from '../src/spec.ts';

export const MIN_PIECE_RATE = 0.4;
export const MAX_PIECE_RATE = 3.0;
export const MAX_BULLET_DRIFT_FRAMES = 12;
export const MIN_DURATION_SEC = 60.0;

export function validateTimeline(tl: Timeline): string[] {
  const errors: string[] = [];

  let cursor = 0;
  for (const shot of tl.shots) {
    const def = SHOTS.find((s) => s.id === shot.id);
    if (!def) {
      errors.push(`shot "${shot.id}": missing from SHOTS`);
      continue;
    }
    if (shot.start !== cursor) {
      errors.push(`shot "${shot.id}": starts at ${shot.start}, expected ${cursor}`);
    }
    if (shot.dur <= 0) {
      errors.push(`shot "${shot.id}": non-positive duration ${shot.dur}`);
    }
    cursor += shot.dur;

    if (shot.kind === 'clip') {
      if (shot.pieces.length === 0) {
        errors.push(`${shot.id}: clip shot has no pieces`);
      }
      const sum = shot.pieces.reduce((a, p) => a + p.frames, 0);
      if (sum !== shot.dur) {
        errors.push(`${shot.id}: pieces cover ${sum} of ${shot.dur} frames`);
      }
      let pCursor = 0;
      shot.pieces.forEach((p, idx) => {
        if (p.start !== pCursor) {
          errors.push(`${shot.id}[${idx}]: piece starts at ${p.start}, expected ${pCursor}`);
        }
        pCursor += p.frames;
        if (p.srcStartFrame < 0) {
          errors.push(`${shot.id}[${idx}]: negative source start (${p.srcStartFrame})`);
        }
        if (p.srcFrames <= 0 || p.frames <= 0) {
          errors.push(`${shot.id}[${idx}]: empty piece (${p.srcFrames} src / ${p.frames} dst)`);
        }
        if (!Number.isFinite(p.rate) || p.rate < MIN_PIECE_RATE || p.rate > MAX_PIECE_RATE) {
          errors.push(
            `${shot.id}[${idx}]: rate ${p.rate.toFixed(3)} out of allowed range [${MIN_PIECE_RATE}, ${MAX_PIECE_RATE}]`,
          );
        }
      });
    }

    if (shot.kind === 'points') {
      if (shot.items.length !== shot.lines.length) {
        errors.push(`${shot.id}: items count (${shot.items.length}) !== lines count (${shot.lines.length})`);
      }
      let prevFrame = -1;
      shot.items.forEach((item, idx) => {
        if (item.frame < 0 || item.frame >= shot.dur) {
          errors.push(`${shot.id}[${idx}]: bullet frame ${item.frame} outside shot [0, ${shot.dur})`);
        }
        if (idx > 0 && item.frame <= prevFrame) {
          errors.push(
            `${shot.id}[${idx}]: bullet frame ${item.frame} is not strictly greater than previous ${prevFrame} ("${item.text}")`,
          );
        }
        prevFrame = item.frame;

        const line = shot.lines[idx];
        if (line) {
          const firstWordExit = Math.round(((line.words[0]?.t1 ?? 0) / 1000) * tl.fps);
          const expected = line.start - shot.start + firstWordExit;
          const delta = item.frame - expected;
          if (Math.abs(delta) > MAX_BULLET_DRIFT_FRAMES) {
            errors.push(
              `${shot.id}[${idx}] (${line.id}): bullet frame ${item.frame} drifts ${delta}f from expected ${expected}f (allowed ±${MAX_BULLET_DRIFT_FRAMES}f)`,
            );
          }
        }
      });
    }

    for (const line of shot.lines) {
      if (line.start < shot.start) {
        errors.push(`${line.id}: starts at ${line.start} before shot "${shot.id}" (${shot.start})`);
      }
      if (line.start + line.frames > shot.start + shot.dur) {
        errors.push(
          `${line.id}: narration (${line.start}+${line.frames}) runs past end of shot "${shot.id}" (${shot.start + shot.dur})`,
        );
      }
    }
  }

  if (cursor !== tl.totalFrames) {
    errors.push(`totalFrames mismatch: sum of shots=${cursor}, timeline.totalFrames=${tl.totalFrames}`);
  }
  if (tl.durationSec < MIN_DURATION_SEC) {
    errors.push(`duration ${tl.durationSec.toFixed(2)}s is below required >=${MIN_DURATION_SEC.toFixed(1)}s floor`);
  }

  for (const cue of tl.sfx) {
    if (cue.frame < 0 || cue.frame >= tl.totalFrames) {
      errors.push(`cue ${cue.name} at frame ${cue.frame} is outside the film [0, ${tl.totalFrames})`);
    }
  }

  for (let i = 0; i < tl.captions.length; i++) {
    const cap = tl.captions[i];
    if (cap.end <= cap.start) {
      errors.push(`caption[${i}] "${cap.text}": empty or inverted span [${cap.start}, ${cap.end})`);
    }
    if (cap.start < 0 || cap.end > tl.totalFrames) {
      errors.push(`caption[${i}] "${cap.text}": span [${cap.start}, ${cap.end}) outside [0, ${tl.totalFrames}]`);
    }
    if (i > 0) {
      const prev = tl.captions[i - 1];
      if (cap.start < prev.end) {
        errors.push(
          `caption[${i}] "${cap.text}" starts at ${cap.start} before caption[${i - 1}] "${prev.text}" ends at ${prev.end}`,
        );
      }
    }
  }

  return errors;
}

const isMain = resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url);
if (isMain) {
  const here = dirname(fileURLToPath(import.meta.url));
  const out = resolve(here, '../build/timeline.json');
  const tl = TIMELINE;

  const errors = validateTimeline(tl);
  if (errors.length > 0) {
    throw new Error(`timeline validation failed (${errors.length} issue(s)):\n  - ${errors.join('\n  - ')}`);
  }

  mkdirSync(dirname(out), {recursive: true});
  writeFileSync(out, JSON.stringify(tl, null, 1) + '\n', 'utf8');

  console.log(
    `timeline: ${tl.totalFrames} frames = ${tl.durationSec.toFixed(2)} s @ ${tl.fps} fps, ${tl.bpm} BPM (beat ${tl.beat} f)`,
  );
  for (const shot of tl.shots) {
    const lines = shot.lines.map((l) => `${l.id}@${l.start - shot.start}+${l.frames}`).join(' ');
    const items =
      shot.items.length > 0 ? '  bullets:[' + shot.items.map((it) => `${it.frame}f`).join(', ') + ']' : '';
    const pieces = shot.pieces
      .map((p) => `${p.file}[${p.srcStartFrame}..+${p.srcFrames} -> ${p.frames}f x${p.rate.toFixed(2)}]`)
      .join(' ');
    console.log(
      `  ${shot.id.padEnd(9)} ${String(shot.start).padStart(5)}  ${String(shot.dur).padStart(3)}f  (${(shot.dur / tl.fps).toFixed(2)}s)  ${lines}${items}${pieces ? '  ' + pieces : ''}`,
    );
  }
  console.log(`cues:`);
  for (const c of tl.sfx) {
    console.log(`  ${String(c.frame).padStart(5)}f  ${(c.frame / tl.fps).toFixed(2)}s  ${c.name}${c.gainDb ? ` (${c.gainDb} dB)` : ''}`);
  }
  console.log(`captions: ${tl.captions.length} (non-overlapping); -> ${out}`);
}
