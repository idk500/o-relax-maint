#!/usr/bin/env python3
"""Round 3 (D3): a timer that was extended must still stop playback when it ends.

n4.b only emits once at the end, with the TOTAL duration it was started with; the listen
fragment's observer j4/i0.b4(Long) stops playback only when that total equals the duration
currently selected in the UI. MaintTimer.extend() restarts the timer with
remaining + extra, so the emitted total never matches and playback ran on forever.

Hook: keep the original comparison, and when it fails also accept the tick when
MaintTimer confirms it equals the total the running timer was started with."""
import sys
import pathlib

root = pathlib.Path(sys.argv[1])


def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")


p = root / "smali/j4/i0.smali"
s = read_smali(p)
header = ".method public b4(Ljava/lang/Long;)V"
if s.count(header) != 1:
    sys.exit(f"j4/i0 b4 header count={s.count(header)}")
i = s.index(header)
j = s.index("\n.end method", i)
body = s[i:j]
anchor = ("    :goto_1\n"
          "    invoke-static {p1, v0}, Lkotlin/jvm/internal/l;->a(Ljava/lang/Object;Ljava/lang/Object;)Z\n\n"
          "    move-result v0\n\n"
          "    if-eqz v0, :cond_3\n")
if body.count(anchor) != 1:
    sys.exit(f"j4/i0 b4 anchor count={body.count(anchor)}")
new = ("    :goto_1\n"
       "    invoke-static {p1, v0}, Lkotlin/jvm/internal/l;->a(Ljava/lang/Object;Ljava/lang/Object;)Z\n\n"
       "    move-result v0\n\n"
       "    if-nez v0, :maint_orig_check\n\n"
       "    invoke-static {p1}, Lcom/orelax/maint/MaintTimer;->isFinishTick(Ljava/lang/Long;)Z\n\n"
       "    move-result v0\n\n"
       "    :maint_orig_check\n"
       "    if-eqz v0, :cond_3\n")
body = body.replace(anchor, new)
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched j4/i0.smali b4 (extended-timer finish hook)")
