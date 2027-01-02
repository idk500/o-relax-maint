#!/usr/bin/env bash
# O Relax Promo v5 build pipeline (run from anywhere; paths are relative to the promo dir):
#   tsc -> tts -> timeline -> audio -> render16x9 -> render9x16 -> covers -> stills -> qa
#
# Usage:
#   bash tools/build.sh                    # runs all stages in foreground
#   bash tools/build.sh --only=timeline    # single stage (or comma-separated list)
#   bash tools/build.sh --only=tsc,timeline,qa
#
# Stages: tsc | tts | timeline | audio | render16x9 | render9x16 | covers | stills | qa | all
# Env:
#   PROMO_PY            Python venv executable (with edge-tts, numpy, imageio-ffmpeg)
#   BROWSER_EXECUTABLE  Chromium headless shell path for Remotion
#   FORCE_TTS=1         Force regenerating TTS audio even if cached
set -euo pipefail
cd "$(dirname "$0")/.."

ONLY="all"
while [ $# -gt 0 ]; do
  case "$1" in
    --only=*)
      ONLY="${1#--only=}"
      ;;
    --only)
      shift
      ONLY="${1:-all}"
      ;;
    -h|--help)
      sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 2
      ;;
  esac
  shift
done

# Auto-detect project venv if PROMO_PY is not explicitly provided
if [ -n "${PROMO_PY:-}" ]; then
  PY="$PROMO_PY"
else
  WS_ROOT="$(cd ../.. && pwd)"
  VENV_PY="$WS_ROOT/orelax-maint-run6-2027-01-02/.tools/venv/bin/python"
  if [ -x "$VENV_PY" ]; then
    PY="$VENV_PY"
  else
    PY="python3"
  fi
fi

BROWSER="${BROWSER_EXECUTABLE:-$HOME/Library/Caches/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-mac-arm64/chrome-headless-shell}"

want_stage() {
  local stage="$1"
  if [ "$ONLY" = "all" ]; then
    return 0
  fi
  case ",$ONLY," in
    *",$stage,"*) return 0 ;;
    *) return 1 ;;
  esac
}

# Validate requested stage names early
if [ "$ONLY" != "all" ]; then
  IFS=',' read -r -a _stages <<< "$ONLY"
  for _s in "${_stages[@]}"; do
    case "$_s" in
      tsc|tts|timeline|audio|render16x9|render9x16|covers|stills|qa|all) ;;
      *)
        echo "Invalid --only stage: '$_s' (expected tsc|tts|timeline|audio|render16x9|render9x16|covers|stills|qa|all)" >&2
        exit 2
        ;;
    esac
  done
fi

mkdir -p build out review

if want_stage tsc; then
  echo "== [tsc] TypeScript check"
  npx tsc --noEmit
fi

if want_stage tts; then
  echo "== [tts] Narration (edge-tts)"
  if [ "${FORCE_TTS:-0}" = "1" ]; then
    "$PY" tools/tts.py --force
  else
    "$PY" tools/tts.py
  fi
fi

if want_stage timeline; then
  echo "== [timeline] Single-source timeline export & assertions"
  node tools/dump_timeline.ts
fi

if want_stage audio; then
  echo "== [audio] Score + SFX + VO bus + two-pass mix"
  "$PY" tools/synth.py
  PROMO_PY="$PY" bash tools/mix.sh
fi

RENDER_TARGETS=""
if want_stage render16x9; then RENDER_TARGETS="${RENDER_TARGETS:+${RENDER_TARGETS},}render16x9"; fi
if want_stage render9x16; then RENDER_TARGETS="${RENDER_TARGETS:+${RENDER_TARGETS},}render9x16"; fi
if want_stage covers; then RENDER_TARGETS="${RENDER_TARGETS:+${RENDER_TARGETS},}covers"; fi

if [ -n "$RENDER_TARGETS" ]; then
  echo "== [render] Single-bundle Remotion render ($RENDER_TARGETS)"
  BROWSER_EXECUTABLE="$BROWSER" node tools/render.ts "--only=$RENDER_TARGETS"
fi

if want_stage render16x9; then
  echo "== [mux16x9] Muxing 16:9 silent MP4 + mix.wav"
  PROMO_PY="$PY" bash tools/mux.sh out/O-Relax-promo-140-silent.mp4 out/O-Relax-promo-140.mp4
fi

if want_stage render9x16; then
  echo "== [mux9x16] Muxing 9:16 silent MP4 + mix.wav"
  PROMO_PY="$PY" bash tools/mux.sh out/O-Relax-promo-140-9x16-silent.mp4 out/O-Relax-promo-140-9x16.mp4
fi

if want_stage stills; then
  echo "== [stills] Review stills & contact sheets (16:9 + 9:16)"
  PROMO_PY="$PY" BROWSER_EXECUTABLE="$BROWSER" node tools/stills.ts
fi

if want_stage qa; then
  echo "== [qa] Automated QA gate"
  PROMO_PY="$PY" node tools/qa.ts
fi

echo "== done (--only=$ONLY)"
ls -lh out/ 2>/dev/null || true
