#!/usr/bin/env python3
"""Round 4: host a code-rendered scene in the listen page.

The page obtains its media player (w3.d) from RelaxMediaPlayerService at exactly one
point — j4.i0$o.onServiceConnected — and later hands it a Surface to draw the background
video on. This patch wraps that instance in com.orelax.maint.ScenePlayer, which draws
procedural scenes itself and forwards everything else. The page (p1, the outer i0)
goes along so the scene can place its motif on the page's control button.

Also adds the localized title "maint_scene_zen" (青松古刹)."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])


def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")


p = root / "smali/j4/i0$o.smali"
s = read_smali(p)
anchor = ("    invoke-virtual {p2}, Lcom/coloros/mediaplayer/service/RelaxMediaPlayerService$b;->b()Lw3/d;\n\n"
          "    move-result-object v0\n\n"
          "    invoke-static {p1, v0}, Lj4/i0;->W2(Lj4/i0;Lw3/d;)V\n")
if s.count(anchor) != 1:
    sys.exit(f"j4/i0$o anchor count={s.count(anchor)}")
new = ("    invoke-virtual {p2}, Lcom/coloros/mediaplayer/service/RelaxMediaPlayerService$b;->b()Lw3/d;\n\n"
       "    move-result-object v0\n\n"
       "    invoke-static {v0, p1}, Lcom/orelax/maint/ScenePlayer;->wrap(Lw3/d;Ljava/lang/Object;)Lw3/d;\n\n"
       "    move-result-object v0\n\n"
       "    invoke-static {p1, v0}, Lj4/i0;->W2(Lj4/i0;Lw3/d;)V\n")
s = s.replace(anchor, new)
p.write_text(s, encoding="utf-8")
print("patched j4/i0$o.smali onServiceConnected (player wrapped by ScenePlayer)")

# --- localized scene title string ---
for values, label in (("res/values/strings.xml", "en"), ("res/values-zh-rCN/strings.xml", "zh")):
    p = root / values
    s = p.read_text(encoding="utf-8")
    close = "</resources>"
    if s.count(close) != 1:
        sys.exit(f"{values} closing anchor count={s.count(close)}")
    name = "maint_scene_zen"
    if f'name="{name}"' in s:
        print(f"{values}: {name} already present, skipped")
        continue
    text = "Pine Temple" if label == "en" else "青松古刹"
    s = s.replace(close, f'    <string name="{name}">{text}</string>\n{close}')
    p.write_text(s, encoding="utf-8")
    print(f"added string {name} ({label})")
