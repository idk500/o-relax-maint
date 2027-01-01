#!/bin/bash
# Apply patches/*.py in numeric order to the freshly decoded tree. Each anchor must hit exactly once.
set -euo pipefail
. "$(dirname "$0")/env.sh"
for f in "$MAINT"/patches/*.py; do
  echo "applying $(basename "$f")"
  python3 -I "$f" "$DECODED"
done
echo "all patches applied"
