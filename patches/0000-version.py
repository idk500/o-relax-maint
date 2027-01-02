#!/usr/bin/env python3
"""Bump versionCode 132 -> 140 and versionName 2.2.29 -> idk500-270102.
Note: apktool keeps version info in apktool.yml, not in the decoded manifest text.
(133 round 1, 134 round-2 baseline, 135 round 3, 136 round 3b, 137 round 4, 138 round 5, 139 round 6, 140 round 7.
scripts/env.sh carries the same pair and verify.sh asserts it.)"""
import sys, pathlib
root = pathlib.Path(sys.argv[1])
p = root / "apktool.yml"
s = p.read_text(encoding="utf-8")
old_c = "versionCode: 132"
old_n = "versionName: 2.2.29"
for old, new in ((old_c, "versionCode: 140"), (old_n, "versionName: idk500-270102")):
    if s.count(old) != 1:
        sys.exit(f"anchor not found exactly once: {old!r} (count={s.count(old)})")
    s = s.replace(old, new)
p.write_text(s, encoding="utf-8")
print("patched", p)
