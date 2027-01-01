#!/usr/bin/env python3
"""Part 4: power adaptations.
- MainActivity.onCreate: apply the 60fps cap (maint_cap_fps, default ON).
Note on the brief's other two items, both recorded in the run report:
- Surface.setFrameRate(30) on scene surfaces: skipped, no safe anchor that covers all
  render paths (o3d internal surfaces are native); would need per-site verification.
- 'stop video decode when backgrounded and not playing': the media player is already
  paused/stopped by the app in that state (paused MediaPlayer does not decode), so the
  change would be a no-op; skipped to avoid touching M0() state logic."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])

def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")

p = root / "smali/com/coloros/relax/ui/MainActivity.smali"
s = read_smali(p)
old = "    invoke-super {p0, p1}, Landroidx/fragment/app/e;->onCreate(Landroid/os/Bundle;)V"
if s.count(old) != 1:
    sys.exit(f"MainActivity super.onCreate anchor count={s.count(old)}")
s = s.replace(old, old + "\n\n    invoke-static {p0}, Lcom/orelax/maint/MaintPower;->applyFpsCap(Landroid/app/Activity;)V")
p.write_text(s, encoding="utf-8")
print("patched MainActivity.onCreate")
