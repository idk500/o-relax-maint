#!/usr/bin/env bash
# Full chain (run from anywhere; paths are relative to the promo project):
#   typecheck -> narration -> timeline -> score/sfx/vo -> mix -> silent render -> mux -> covers
# Reuses existing narration audio; set FORCE_TTS=1 after editing src/lines.json.
# Needs a venv with edge-tts, numpy, imageio-ffmpeg:  export PROMO_PY=/path/to/venv/bin/python
set -euo pipefail
cd "$(dirname "$0")/.."

PY=${PROMO_PY:-python3}
BROWSER=${BROWSER_EXECUTABLE:-$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell}
TTS_FLAG=(); [ "${FORCE_TTS:-0}" = "1" ] && TTS_FLAG=(--force)

echo "== 1/7 tsc"
npx tsc --noEmit

echo "== 2/7 narration (edge-tts)"
"$PY" tools/tts.py "${TTS_FLAG[@]}"

echo "== 3/7 timeline"
node tools/dump_timeline.ts | head -12

echo "== 4/7 score + sfx + vo bus"
"$PY" tools/synth.py

echo "== 5/7 mix"
PROMO_PY="$PY" bash tools/mix.sh

echo "== 6/7 silent render + mux"
npx remotion render src/index.tsx Promo out/O-Relax-promo-140-silent.mp4 \
  --browser-executable="$BROWSER" --codec=h264 --crf=15 --log=error
PROMO_PY="$PY" bash tools/mux.sh

echo "== 7/7 covers"
for ratio in 16x9 4x3 9x16; do
  id="Cover${ratio}"
  npx remotion still src/index.tsx "$id" "out/cover-${ratio}.png" \
    --browser-executable="$BROWSER" --log=error
done
ls -l out/
