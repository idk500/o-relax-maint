#!/bin/bash
# One-command rebuild from scratch: decode -> patches -> java -> apktool b -> sign -> verify.
set -euo pipefail
. "$(dirname "$0")/env.sh"
"$MAINT/scripts/decode.sh"
"$MAINT/scripts/apply-patches.sh"
# Round 5 P3: generate the slim content pack into the decoded assets
# (md5-verifies every file against the catalog; skipped when the mirror is absent).
# SLIM_PACK=0 builds the "online" variant without the pack (round 6: the public release
# candidate — the app then downloads content from the catalog's host as the original does).
SLIM_PACK="${SLIM_PACK:-1}"
if [ "$SLIM_PACK" = "0" ]; then
    echo "slim pack: disabled by SLIM_PACK=0"
elif [ -d "$WS/orelax-re/mirror/relax" ]; then
    python3 -I "$MAINT/scripts/make-slim-pack.py" "$DECODED" "$WS/orelax-re/mirror" "$MAINT/assets-src/catalog-zh.json"
else
    echo "slim pack: mirror not found, building without it"
fi
"$MAINT/scripts/build-java.sh"
"$APKTOOL" b "$DECODED" -o "$UNSIGNED" > "$MAINT_BUILD/apktool-build.log" 2>&1
"$SIGN" "$UNSIGNED" "$OUT_APK"
"$MAINT/scripts/verify.sh"
echo "BUILD OK: $OUT_APK ($(du -h "$OUT_APK" | cut -f1))"
