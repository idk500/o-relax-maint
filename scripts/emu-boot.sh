#!/bin/bash
# Boot the ncm_test AVD headless (reuses it if already online) and wait for boot completion.
set -euo pipefail
. "$(dirname "$0")/env.sh"
if ! "$ADB" devices 2>/dev/null | grep -q "emulator-.*device"; then
  nohup "$SDK/emulator/emulator" -avd ncm_test -no-window -no-audio -no-boot-anim -no-snapshot-save > "$MAINT_BUILD/emu.log" 2>&1 &
  "$ADB" wait-for-device
fi
for i in $(seq 1 120); do
  [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break
  sleep 2
done
echo "boot_completed=$("$ADB" shell getprop sys.boot_completed | tr -d '\r') sdk=$("$ADB" shell getprop ro.build.version.sdk | tr -d '\r')"
