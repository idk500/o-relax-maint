// Exports the timeline (single source: src/spec.ts) for the audio tools and prints a summary.
//   node tools/dump_timeline.ts
// Fails loudly when the data does not add up (clip pieces vs shot duration, line inside shot, cue range).
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHOTS} from '../src/spec.ts';
import {TIMELINE} from '../src/spec.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../build/timeline.json');
const tl = TIMELINE;

for (const shot of tl.shots) {
  const def = SHOTS.find((s) => s.id === shot.id)!;
  if (shot.kind === 'clip') {
    const sum = shot.pieces.reduce((a, p) => a + p.frames, 0);
    if (sum !== shot.dur) throw new Error(`${shot.id}: pieces cover ${sum} of ${shot.dur} frames`);
    for (const p of shot.pieces) {
      if (p.srcStartFrame < 0) throw new Error(`${shot.id}: negative source start`);
    }
  }
  for (const line of shot.lines) {
    if (line.start < shot.start) throw new Error(`${line.id}: starts before its shot`);
    if (line.start + line.frames > shot.start + shot.dur) {
      throw new Error(`${line.id}: narration runs past the end of shot ${shot.id} (${def.kind})`);
    }
  }
}
for (const cue of tl.sfx) {
  if (cue.frame < 0 || cue.frame >= tl.totalFrames) throw new Error(`cue ${cue.name} at frame ${cue.frame} is outside the film`);
}
for (const cap of tl.captions) {
  if (cap.end <= cap.start) throw new Error(`empty caption "${cap.text}"`);
}

mkdirSync(dirname(out), {recursive: true});
writeFileSync(out, JSON.stringify(tl, null, 1) + '\n', 'utf8');

console.log(`timeline: ${tl.totalFrames} frames = ${tl.durationSec.toFixed(2)} s @ ${tl.fps} fps, ${tl.bpm} BPM (beat ${tl.beat} f)`);
for (const shot of tl.shots) {
  const lines = shot.lines.map((l) => `${l.id}@${l.start - shot.start}+${l.frames}`).join(' ');
  const pieces = shot.pieces.map((p) => `${p.file}[${p.srcStartFrame}..+${p.srcFrames} -> ${p.frames}f x${p.rate.toFixed(2)}]`).join(' ');
  console.log(
    `  ${shot.id.padEnd(9)} ${String(shot.start).padStart(5)}  ${String(shot.dur).padStart(3)}f  (${(shot.dur / tl.fps).toFixed(2)}s)  ${lines}${pieces ? '  ' + pieces : ''}`,
  );
}
console.log(`cues:`);
for (const c of tl.sfx) console.log(`  ${String(c.frame).padStart(5)}f  ${(c.frame / tl.fps).toFixed(2)}s  ${c.name}${c.gainDb ? ` (${c.gainDb} dB)` : ''}`);
console.log(`captions: ${tl.captions.length}; -> ${out}`);
