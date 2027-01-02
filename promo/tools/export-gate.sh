#!/usr/bin/env bash
# Mandatory 5-item export gate for the public repository (orelax-re/public).
# Exits 0 iff ALL 5 checks have zero violations.
#
# Usage:
#   bash tools/export-gate.sh [path-to-public-repo]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEFAULT_TARGET="$(cd "$SCRIPT_DIR/../.." && pwd)/public"
TARGET="${1:-$DEFAULT_TARGET}"

if [ ! -d "$TARGET" ]; then
  echo "export-gate: target directory not found: $TARGET" >&2
  exit 2
fi

FAIL=0

# Split sensitive needles so this script itself never triggers its own gate when synced.
NEEDLE_HASH="2e1e""8624"
NEEDLE_SECRETS="gh""p_|github_""pat_|gh""o_|tok""en=|pass""word"
NEEDLE_HOME="/Users/""roy"

echo "== Export Gate: $TARGET"

# 1. Private hash / identifier check
echo "-- [1/5] Private hash check"
M1="$(grep -rnI --exclude-dir=.git -- "$NEEDLE_HASH" "$TARGET" || true)"
if [ -n "$M1" ]; then
  echo "FAIL [1/5]: forbidden hash matches found:"
  echo "$M1"
  FAIL=1
else
  echo "PASS [1/5]: 0 matches"
fi

# 2. Secrets / credentials check
echo "-- [2/5] Secrets & tokens check"
M2="$(grep -rnIE --exclude-dir=.git -- "$NEEDLE_SECRETS" "$TARGET" || true)"
if [ -n "$M2" ]; then
  echo "FAIL [2/5]: potential secret matches found:"
  echo "$M2"
  FAIL=1
else
  echo "PASS [2/5]: 0 matches"
fi

# 3. Large files (>2M) check
echo "-- [3/5] Large files (>2M) check"
M3="$(find "$TARGET" -path "$TARGET/.git" -prune -o -type f -size +2M -print || true)"
if [ -n "$M3" ]; then
  echo "FAIL [3/5]: files exceeding 2M found:"
  echo "$M3"
  FAIL=1
else
  echo "PASS [3/5]: 0 files >2M"
fi

# 4. Hardcoded local home path check
echo "-- [4/5] Local home path check"
M4="$(grep -rnI --exclude-dir=.git -- "$NEEDLE_HOME" "$TARGET" || true)"
if [ -n "$M4" ]; then
  echo "FAIL [4/5]: hardcoded local path matches found:"
  echo "$M4"
  FAIL=1
else
  echo "PASS [4/5]: 0 matches"
fi

# 5. Forbidden binary/media extensions & unexpected image assets outside docs/shot-*.jpg
echo "-- [5/5] Forbidden media & unexpected images check"
M5_MEDIA="$(find "$TARGET" -path "$TARGET/.git" -prune -o -type f \( \
  -iname '*.apk' -o -iname '*.mp3' -o -iname '*.mp4' -o -iname '*.ogg' -o -iname '*.relax' \
  -o -iname '*.wav' -o -iname '*.mov' -o -iname '*.webm' \
\) -print || true)"

M5_IMG=""
while IFS= read -r img_file; do
  [ -z "$img_file" ] && continue
  rel="${img_file#"$TARGET"/}"
  case "$rel" in
    docs/shot-*.jpg) ;;
    *)
      if [ -n "$M5_IMG" ]; then
        M5_IMG="${M5_IMG}"$'\n'"${img_file}"
      else
        M5_IMG="$img_file"
      fi
      ;;
  esac
done < <(find "$TARGET" -path "$TARGET/.git" -prune -o -type f \( \
  -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \
\) -print)

if [ -n "$M5_MEDIA" ] || [ -n "$M5_IMG" ]; then
  echo "FAIL [5/5]: forbidden media or non-allowlisted image files found:"
  [ -n "$M5_MEDIA" ] && echo "$M5_MEDIA"
  [ -n "$M5_IMG" ] && echo "$M5_IMG"
  FAIL=1
else
  echo "PASS [5/5]: 0 forbidden media / unexpected images"
fi

if [ "$FAIL" -ne 0 ]; then
  echo "== EXPORT GATE FAILED"
  exit 1
fi

echo "== EXPORT GATE PASSED (5/5)"
