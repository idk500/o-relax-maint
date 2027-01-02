#!/usr/bin/env bash
# Mix build/bgm.wav + build/sfx.wav + build/vo_bus.wav -> build/mix.wav
#   bed = bgm + sfx; the narration bus ducks the bed (sidechaincompress); loudnorm -15 LUFS.
# Duration is forced to the film length taken from build/timeline.json.
set -euo pipefail
cd "$(dirname "$0")/.."

PY=${PROMO_PY:-python3}
FFMPEG=${FFMPEG:-$("$PY" -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")}
T=$(node -e "const t=require('./build/timeline.json'); console.log((t.totalFrames/t.fps).toFixed(3))")

"$FFMPEG" -hide_banner -loglevel error -y \
  -i build/bgm.wav -i build/sfx.wav -i build/vo_bus.wav \
  -filter_complex "
    [0:a][1:a]amix=inputs=2:duration=longest:normalize=0[bed];
    [bed][2:a]sidechaincompress=threshold=0.02:ratio=8:attack=8:release=420[ducked];
    [ducked][2:a]amix=inputs=2:duration=longest:normalize=0,apad=whole_dur=${T},atrim=0:${T},loudnorm=I=-15:TP=-1.2[aout]
  " \
  -map "[aout]" -ar 48000 -c:a pcm_s16le build/mix.wav

echo "mix.wav  target ${T}s"
# note: `|| true` — head closes the pipe after the first match, grep then dies
# with SIGPIPE (141) and pipefail would fail the whole script on a cosmetic line
"$FFMPEG" -hide_banner -i build/mix.wav 2>&1 | grep -E 'Duration' | head -1 || true
