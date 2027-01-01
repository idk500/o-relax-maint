#!/bin/bash
# Fresh decode of the original APK into build/decoded.
set -euo pipefail
. "$(dirname "$0")/env.sh"
shasum -a 256 -c "$MAINT/original/ORIGINAL.sha256" --status || { echo "ERROR: original APK hash mismatch"; exit 1; }
rm -rf "$DECODED"
mkdir -p "$MAINT_BUILD"
"$APKTOOL" d -f -o "$DECODED" "$ORIG_APK" > "$MAINT_BUILD/decode.log" 2>&1
echo "decode ok: $(find "$DECODED" -name '*.smali' | wc -l | tr -d ' ') smali files"
