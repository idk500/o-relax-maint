#!/usr/bin/env python3
"""Tap the first UI node whose text or content-desc contains the given string.
usage: ui-tap.py <substring> [dry]"""
import subprocess, sys, re, os
ADB = "${HOME}/Library/Android/sdk/platform-tools/adb"
target = sys.argv[1]
dry = len(sys.argv) > 2 and sys.argv[2] == "dry"
subprocess.run([ADB, "shell", "uiautomator", "dump", "/sdcard/uidump.xml"], capture_output=True)
xml = subprocess.run([ADB, "shell", "cat", "/sdcard/uidump.xml"], capture_output=True, text=True).stdout
# find all nodes with bounds; text or content-desc attributes
best = None
for m in re.finditer(r'<node[^>]*?/?>', xml):
    tag = m.group(0)
    tm = re.search(r'text="([^"]*)"', tag)
    dm = re.search(r'content-desc="([^"]*)"', tag)
    bm = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', tag)
    if not bm: continue
    txt = (tm.group(1) if tm else "") + "|" + (dm.group(1) if dm else "")
    if target in txt:
        x1, y1, x2, y2 = map(int, bm.groups())
        if (x2-x1) <= 0 or (y2-y1) <= 0: continue
        best = ((x1+x2)//2, (y1+y2)//2, txt[:60])
        # prefer clickable nodes
        if 'clickable="true"' in tag: break
if not best:
    print(f"NOT FOUND: {target}")
    sys.exit(1)
x, y, txt = best
print(f"TAP ({x},{y}) <- {txt}")
if not dry:
    subprocess.run([ADB, "shell", "input", "tap", str(x), str(y)])
