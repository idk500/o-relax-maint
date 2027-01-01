#!/bin/bash
# Release gate: signing cert, package name, versionCode / versionName must match env.sh.
set -euo pipefail
export JAVA_HOME=/opt/homebrew/opt/openjdk@17
. "$(dirname "$0")/env.sh"
[ -f "$OUT_APK" ] || { echo "ERROR: $OUT_APK missing"; exit 1; }
CERTS=$("$BT/apksigner" verify --print-certs "$OUT_APK")
echo "$CERTS" | grep -q "61ed377e85d386a8dfee6b864bd85b0bfaa5af81" || { echo "ERROR: wrong signing cert"; echo "$CERTS"; exit 1; }
BADGING=$("$BT/aapt2" dump badging "$OUT_APK" 2>/dev/null | grep -E "^package" | head -1)
echo "$BADGING"
echo "$BADGING" | grep -q "name='com.oneplus.relax'" || { echo "ERROR: unexpected package name"; exit 1; }
echo "$BADGING" | grep -q "versionCode='$MAINT_VC' " || { echo "ERROR: versionCode is not $MAINT_VC"; exit 1; }
echo "$BADGING" | grep -q "versionName='$MAINT_VN'" || { echo "ERROR: versionName is not $MAINT_VN"; exit 1; }
echo "$CERTS" | grep "SHA-1 digest"
shasum -a 256 "$OUT_APK"
echo "VERIFY OK"
