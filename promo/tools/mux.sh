#!/usr/bin/env bash
# Mux a silent render (16:9 or 9:16) with build/mix.wav (AAC 192k, video copied as-is).
#   tools/mux.sh [silent.mp4] [out.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PROMO_PY:-python3}
FFMPEG=${FFMPEG:-$("$PY" -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")}
SILENT=${1:-out/O-Relax-promo-140-silent.mp4}
OUT=${2:-out/O-Relax-promo-140.mp4}

mkdir -p "$(dirname "$OUT")"

"$FFMPEG" -hide_banner -loglevel error -y -i "$SILENT" -i build/mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart "$OUT"
echo "muxed -> $OUT"
# `|| true`: head closes the pipe early -> grep dies of SIGPIPE under pipefail
"$FFMPEG" -hide_banner -i "$OUT" 2>&1 | grep -E 'Duration|Stream #0' | head -5 || true
