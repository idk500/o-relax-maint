#!/bin/bash
set -euo pipefail
. "$(dirname "$0")/env.sh"
"$ADB" emu kill 2>/dev/null || true
sleep 3
echo "emulator stopped"
