#!/usr/bin/env bash
# Mix build/bgm.wav + build/sfx.wav + build/vo_bus.wav -> build/mix.wav
#   1) Voice conditioning (85 Hz HPF, gentle compressor + soft limiter) to tame TTS crest factor
#   2) Gentle natural sidechain ducking on BGM ONLY (SFX chimes/felt-piano stay uncrushed!)
#   3) True two-pass linear loudnorm (I=-15, TP=-1.5, LRA=11 -> leaves 0.5 dB margin for AAC 192k)
# Duration is forced to the film length taken from build/timeline.json.
set -euo pipefail
cd "$(dirname "$0")/.."

PY=${PROMO_PY:-python3}
FFMPEG=${FFMPEG:-$("$PY" -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")}
T=$(node -e "const t=require('./build/timeline.json'); console.log((t.totalFrames/t.fps).toFixed(3))")

PRE=build/mix_pre.wav
OUT=build/mix.wav
trap 'rm -f "$PRE"' EXIT

# Step 1: Condition voice (HPF + subtle vocal warmth & silky de-ess EQ + gentle comp/limiter),
#         duck BGM only (smooth 15ms attack / 520ms release / 4.5:1), sum with SFX & voice
"$FFMPEG" -hide_banner -loglevel error -y \
  -i build/bgm.wav -i build/sfx.wav -i build/vo_bus.wav \
  -filter_complex "
    [2:a]pan=stereo|c0=c0|c1=c0,highpass=f=85,equalizer=f=220:t=q:w=0.9:g=1.2,equalizer=f=3400:t=q:w=1.2:g=-1.5,equalizer=f=6400:t=q:w=1.3:g=-2.8,highshelf=f=9000:t=q:w=0.7:g=-1.8,acompressor=threshold=0.05:ratio=3.0:attack=14:release=160:knee=4:makeup=1.9,alimiter=limit=0.398:attack=5:release=60:level=false,asplit=2[vo_sc][vo_mix];
    [0:a][vo_sc]sidechaincompress=threshold=0.025:ratio=4.5:attack=15:release=520:knee=4[bgm_ducked];
    [bgm_ducked][1:a][vo_mix]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur=${T},atrim=0:${T}[pre]
  " \
  -map "[pre]" -ar 48000 -ac 2 -c:a pcm_s16le "$PRE"

# Step 2: True two-pass loudnorm (Pass 1 measure -> Pass 2 apply with linear=true & assert linear)
"$PY" - "$FFMPEG" "$PRE" "$OUT" <<'PY'
import json
import subprocess
import sys

ffmpeg, pre, out = sys.argv[1], sys.argv[2], sys.argv[3]
target = "I=-15:TP=-1.5:LRA=11"

def parse_ln(stderr: str) -> dict:
    i0 = stderr.rfind("{")
    i1 = stderr.rfind("}")
    if i0 < 0 or i1 < i0:
        raise RuntimeError(f"loudnorm JSON not found in stderr:\n{stderr}")
    return json.loads(stderr[i0 : i1 + 1])

# Pass 1: measure
p1 = subprocess.run(
    [ffmpeg, "-hide_banner", "-i", pre, "-af", f"loudnorm={target}:print_format=json", "-f", "null", "-"],
    capture_output=True, text=True, check=True,
)
m1 = parse_ln(p1.stderr)

# Pass 2: apply linear loudnorm
af2 = (
    f"loudnorm={target}:"
    f"measured_I={m1['input_i']}:measured_TP={m1['input_tp']}:"
    f"measured_LRA={m1['input_lra']}:measured_thresh={m1['input_thresh']}:"
    f"offset={m1['target_offset']}:linear=true:print_format=json"
)
p2 = subprocess.run(
    [ffmpeg, "-hide_banner", "-y", "-i", pre, "-af", af2, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out],
    capture_output=True, text=True, check=True,
)
m2 = parse_ln(p2.stderr)
norm_type = m2.get("normalization_type", "unknown")
print(
    f"loudnorm pass2: mode={norm_type}  "
    f"I={m2['output_i']} LUFS  TP={m2['output_tp']} dBTP  LRA={m2['output_lra']} LU"
)
if norm_type.lower() != "linear":
    raise SystemExit(f"ERROR: expected linear loudnorm, got {norm_type!r} (input_tp={m1['input_tp']}, input_i={m1['input_i']})")
PY

echo "mix.wav  target ${T}s"
# note: `|| true` — head closes the pipe after the first match, grep then dies
# with SIGPIPE (141) and pipefail would fail the whole script on a cosmetic line
"$FFMPEG" -hide_banner -i "$OUT" 2>&1 | grep -E 'Duration' | head -1 || true
