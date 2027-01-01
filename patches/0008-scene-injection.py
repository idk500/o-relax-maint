#!/usr/bin/env python3
"""Part C: scene injection hooks (presentation-level; gated by maint_inject_scenes, default OFF).

- e4/k.smali x(List,d) — the media-sorting step of the online listen LiveData path:
  inject the scene into the sorted category list right before its single return.
- e4/b.smali <init>(Context,SharedPreferences) — the offline built-in path: inject into
  the freshly built category list BEFORE it is stored in field d, so the id->media map
  (field e) that is derived from the same register picks the scene up too.
- New localized string res "maint_scene_test" for the scene title."""
import sys
import pathlib

root = pathlib.Path(sys.argv[1])


def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")


def method_slice(text, header):
    i = text.index(header)
    j = text.index("\n.end method", i)
    return i, j


CALL = ("    invoke-static {v0}, Lcom/orelax/maint/MaintScenes;->injectCategories(Ljava/util/List;)Ljava/util/List;\n\n"
        "    move-result-object v0\n")

# --- e4/k.smali: x() single exit (online path) ---
p = root / "smali/e4/k.smali"
s = read_smali(p)
i, j = method_slice(s, ".method private final x(Ljava/util/List;Lec/d;)Ljava/lang/Object;")
body = s[i:j]
anchor = "    :cond_9\n    check-cast p1, Ljava/util/List;\n\n    return-object p1"
if body.count(anchor) != 1:
    sys.exit(f"e4/k x() anchor count={body.count(anchor)}")
new = ("    :cond_9\n    check-cast p1, Ljava/util/List;\n\n"
       "    invoke-static {p1}, Lcom/orelax/maint/MaintScenes;->injectCategories(Ljava/util/List;)Ljava/util/List;\n\n"
       "    move-result-object p1\n\n"
       "    return-object p1")
body = body.replace(anchor, new)
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched e4/k.smali x() (online path)")

# --- e4/b.smali: constructor, before field d iput (offline built-in path) ---
p = root / "smali/e4/b.smali"
s = read_smali(p)
i, j = method_slice(s, ".method private constructor <init>(Landroid/content/Context;Landroid/content/SharedPreferences;)V")
body = s[i:j]
anchor = "    iput-object v0, v1, Le4/b;->d:Ljava/util/List;"
if body.count(anchor) != 1:
    sys.exit(f"e4/b ctor anchor count={body.count(anchor)}")
body = body.replace(anchor, CALL + anchor)
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched e4/b.smali <init> (offline path)")

# --- localized scene title string ---
for values, label in (("res/values/strings.xml", "en"), ("res/values-zh-rCN/strings.xml", "zh")):
    p = root / values
    s = p.read_text(encoding="utf-8")
    anchor = "</resources>"
    if s.count(anchor) != 1:
        sys.exit(f"{values} closing anchor count={s.count(anchor)}")
    name = "maint_scene_test"
    if f'name="{name}"' in s:
        print(f"{values}: {name} already present, skipped")
        continue
    text = "Maint test scene" if label == "en" else "维护版测试场景"
    s = s.replace(anchor, f'    <string name="{name}">{text}</string>\n{anchor}')
    p.write_text(s, encoding="utf-8")
    print(f"added string {name} ({label})")
