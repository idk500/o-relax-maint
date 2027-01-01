#!/bin/bash
# Compile java/ against android.jar, dex with d8, baksmali into smali_classes2.
# A javac failure is fatal (round 3, D8: `|| true` used to let a broken build continue
# with the previous classes2.dex or without the maintenance classes at all).
set -euo pipefail
. "$(dirname "$0")/env.sh"
rm -rf "$MAINT_BUILD/classes" "$MAINT_BUILD/classes2.dex" "$DECODED/smali_classes2"
mkdir -p "$MAINT_BUILD/classes" "$MAINT_BUILD"
BOOT="$SDK/platforms/android-$ANDROID_PLATFORM/android.jar"
[ -f "$BOOT" ] || { echo "ERROR: missing $BOOT"; exit 1; }
JAVAC_LOG="$MAINT_BUILD/javac.log"

# Prints javac output minus the boilerplate warnings; fails when javac failed.
javac_filter() {
  local rc=$1
  grep -v "bootstrap class path\|deprecat\|^Note:\|^注:" "$JAVAC_LOG" || true
  if [ "$rc" != "0" ]; then echo "ERROR: javac failed (exit $rc), see $JAVAC_LOG"; exit "$rc"; fi
}

SOURCES=$(find "$MAINT/java" -name '*.java')
# Compile-time stubs for obfuscated app classes: javac classpath ONLY, never dexed.
STUB_CLASSES="$MAINT_BUILD/stub-classes"
STUBS=$(find "$MAINT/stubs" -name '*.java' 2>/dev/null || true)
CP="$BOOT"
if [ -n "$STUBS" ]; then
  rm -rf "$STUB_CLASSES"
  mkdir -p "$STUB_CLASSES"
  set +e
  "$JAVAC" -source 1.8 -target 1.8 -nowarn -encoding UTF-8 -bootclasspath "$BOOT" -d "$STUB_CLASSES" $STUBS > "$JAVAC_LOG" 2>&1
  rc=$?
  set -e
  javac_filter $rc
  CP="$STUB_CLASSES:$BOOT"
  echo "stubs compiled to classpath: $(find "$STUB_CLASSES" -name '*.class' | wc -l | tr -d ' ') classes"
fi
if [ -n "$SOURCES" ]; then
  set +e
  "$JAVAC" -source 1.8 -target 1.8 -nowarn -encoding UTF-8 \
    -bootclasspath "$BOOT" \
    -classpath "$CP" -d "$MAINT_BUILD/classes" $SOURCES > "$JAVAC_LOG" 2>&1
  rc=$?
  set -e
  javac_filter $rc
  CLASS_COUNT=$(find "$MAINT_BUILD/classes" -name '*.class' | wc -l | tr -d ' ')
  [ "$CLASS_COUNT" != "0" ] || { echo "ERROR: javac produced no classes"; exit 1; }
  STUB_LEAK=$(find "$MAINT_BUILD/classes" -name '*.class' | grep -c -E "com/coloros/relax|^\./w3/|^w3/|/w3/|/y3/" || true)
  if [ "$STUB_LEAK" != "0" ]; then echo "ERROR: stub classes leaked into dex input"; exit 1; fi
  "$BT/d8" --release --min-api 26 --lib "$BOOT" \
    --output "$MAINT_BUILD" $(find "$MAINT_BUILD/classes" -name '*.class')
  mv "$MAINT_BUILD/classes.dex" "$MAINT_BUILD/classes2.dex"
  "$JAVA" -cp "$SMALI_CP" com.android.tools.smali.baksmali.Main disassemble \
    "$MAINT_BUILD/classes2.dex" -o "$DECODED/smali_classes2"
  echo "java ok: $CLASS_COUNT classes -> $(find "$DECODED/smali_classes2" -name '*.smali' | wc -l | tr -d ' ') classes2 smali files"
else
  echo "no java sources"
fi
