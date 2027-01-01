#!/usr/bin/env python3
"""Part 2: content gating fixes behind maintenance switches (defaults ON).
- e4.s.f(): skip the isDolby filter when maint_show_dolby_content is true.
- t4.a.c(): force isSupportSpaceScenes true when maint_force_space_scenes is true
  (the d() high-performance downgrade check is untouched).
- BaseApplication.onCreate: initialize com.orelax.maint.MaintPrefs early.
- g4.a0: long-press on the version information dialog opens the maintenance settings.
Switches off => original behaviour bit-for-bit."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])

def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")

def method_slice(text, header):
    i = text.index(header)
    j = text.index("\n.end method", i)
    return i, j

# --- e4/s.smali f() entry hook ---
p = root / "smali/e4/s.smali"
s = read_smali(p)
i, j = method_slice(s, ".method private final f(Ljava/util/List;)Ljava/util/List;")
body = s[i:j]
old = "    .end annotation\n\n    new-instance v0, Ljava/util/ArrayList;"
if body.count(old) != 1:
    sys.exit(f"e4/s f() anchor count={body.count(old)}")
new = ("    .end annotation\n\n"
       "    iget-object v0, p0, Le4/s;->a:Landroid/content/Context;\n\n"
       "    invoke-static {v0}, Lcom/orelax/maint/MaintPrefs;->showDolby(Landroid/content/Context;)Z\n\n"
       "    move-result v0\n\n"
       "    if-eqz v0, :maint_dolby_filter\n\n"
       "    return-object p1\n\n"
       "    :maint_dolby_filter\n"
       "    new-instance v0, Ljava/util/ArrayList;")
body = body.replace(old, new)
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched", p)

# --- t4/a.smali c() entry hook ---
p = root / "smali/t4/a.smali"
s = read_smali(p)
old = "    .locals 1\n\n    sget-boolean v0, Lt4/a;->b:Z"
if s.count(old) != 1:
    sys.exit(f"t4/a c() anchor count={s.count(old)}")
new = ("    .locals 1\n\n"
       "    invoke-static {}, Lcom/orelax/maint/MaintPrefs;->forceSpaceScenes()Z\n\n"
       "    move-result v0\n\n"
       "    if-eqz v0, :maint_space_orig\n\n"
       "    const/4 v0, 0x1\n\n"
       "    return v0\n\n"
       "    :maint_space_orig\n"
       "    sget-boolean v0, Lt4/a;->b:Z")
s = s.replace(old, new)
p.write_text(s, encoding="utf-8")
print("patched", p)

# --- BaseApplication.onCreate: MaintPrefs.init ---
p = root / "smali/com/coloros/relax/BaseApplication.smali"
s = read_smali(p)
old = ".method public onCreate()V"
if s.count(old) != 1:
    sys.exit(f"BaseApplication onCreate header count={s.count(old)}")
i = s.index(old)
j = s.index("\n.end method", i)
body = s[i:j]
anchor = "    invoke-super {p0}, Landroid/app/Application;->onCreate()V"
if body.count(anchor) != 1:
    sys.exit(f"BaseApplication super.onCreate anchor count={body.count(anchor)}")
body = body.replace(anchor, anchor + "\n\n    invoke-static {p0}, Lcom/orelax/maint/MaintPrefs;->init(Landroid/content/Context;)V")
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched", p)

# --- g4/c0.smali: About page toolbar long-press hook ---
# The maintenance entry: long-press on the About page toolbar (title area). The page's
# RecyclerView is full of clickable rows (they swallow container long-presses) and the
# version TextView's touches are swallowed higher up; the toolbar demonstrably receives
# touches (its back-navigation button works) and its title area is free.
p = root / "smali/g4/c0.smali"
s = read_smali(p)
old_locals = ".method public N0(Landroid/view/View;Landroid/os/Bundle;)V"
if s.count(old_locals) != 1:
    sys.exit(f"g4/c0 N0 header count={s.count(old_locals)}")
# N0 has .locals 1 (v0) + params p0/p1/p2; bump to 3 so v2 is a free scratch register
i = s.index(old_locals)
j = s.index(".locals", i)
line_end = s.index("\n", j)
s = s[:j] + ".locals 3" + s[line_end:]
old = ("    check-cast p2, Lcom/coui/appcompat/toolbar/COUIToolbar;\n\n"
       "    const v0, 0x7f08041b\n\n"
       "    invoke-virtual {p2, v0}, Lcom/coui/appcompat/toolbar/COUIToolbar;->setNavigationIcon(I)V")
if s.count(old) != 1:
    sys.exit(f"g4/c0 toolbar anchor count={s.count(old)}")
new = (old + "\n\n"
       "    new-instance v2, Lcom/orelax/maint/MaintSettings$LongClick;\n\n"
       "    invoke-direct {v2}, Lcom/orelax/maint/MaintSettings$LongClick;-><init>()V\n\n"
       "    invoke-virtual {p2, v2}, Landroid/view/View;->setOnLongClickListener(Landroid/view/View$OnLongClickListener;)V")
s = s.replace(old, new)
p.write_text(s, encoding="utf-8")
print("patched", p)
