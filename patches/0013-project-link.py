#!/usr/bin/env python3
"""Round 6 P-Link: a visible "project page & feedback" row on the About page.

The About page is fragment g4/c0. Its row list is built by the private R1() as
List<c1$e> (position 0 = header, 1 user agreement, 2 privacy notice, 3 open source
licenses); clicks are dispatched by position in the inner class g4/c0$a.a(View, int).
This patch
  - appends our row at the end of R1() through MaintProject.append(list, fragment)
    (it constructs c1$e(title, null, null, 7, null) — the same shape the stock rows
    use, their 5th argument defaults to null in the synthetic constructor), and
  - lets MaintProject.onAboutClick(fragment, view, position) consume the click on our
    row before the stock dispatch runs (other positions fall through untouched), and
  - passes the version line through MaintProject.versionLabel (a "community build" suffix).
The URL is baked into the APK: https://idk500.github.io/o-relax-maint/ (project site,
GitHub Pages from docs/, since round 7 / v140; 139 pointed at the account-level site)."""
import sys, pathlib

root = pathlib.Path(sys.argv[1])

def patch(rel, anchor, replacement):
    p = root / rel
    s = p.read_text(encoding="utf-8")
    if "MaintProject" in s:
        sys.exit(f"{rel}: already patched")
    if s.count(anchor) != 1:
        sys.exit(f"{rel}: anchor not found exactly once (count={s.count(anchor)})")
    s = s.replace(anchor, replacement)
    p.write_text(s, encoding="utf-8")
    print("patched", rel)

# 1. the end of R1(): the list v3 gets our row before it is returned.
#    R1() is `.locals 25`, so p0 lives in v25 — a non-range invoke may only name v0..v15;
#    v0..v2 (the three item locals) are dead after the last add, so p0 is copied to v0.
patch("smali/g4/c0.smali",
      "    invoke-virtual {v3, v2}, Ljava/util/ArrayList;->add(Ljava/lang/Object;)Z\n"
      "\n"
      "    return-object v3\n"
      ".end method\n"
      "\n"
      ".method private static final S1(Lo4/k;Landroid/view/View;)V\n",
      "    invoke-virtual {v3, v2}, Ljava/util/ArrayList;->add(Ljava/lang/Object;)Z\n"
      "\n"
      "    move-object/from16 v0, p0\n"
      "\n"
      "    invoke-static {v3, v0}, Lcom/orelax/maint/MaintProject;->append(Ljava/util/List;Ljava/lang/Object;)V\n"
      "\n"
      "    return-object v3\n"
      ".end method\n"
      "\n"
      ".method private static final S1(Lo4/k;Landroid/view/View;)V\n")

# 2. the click listener: our row is consumed first (v0 is reassigned right after)
patch("smali/g4/c0$a.smali",
      ".method public a(Landroid/view/View;I)V\n"
      "    .locals 1\n"
      "\n"
      "    const-string v0, \"view\"\n",
      ".method public a(Landroid/view/View;I)V\n"
      "    .locals 1\n"
      "\n"
      "    iget-object v0, p0, Lg4/c0$a;->a:Lg4/c0;\n"
      "\n"
      "    invoke-static {v0, p1, p2}, Lcom/orelax/maint/MaintProject;->onAboutClick(Ljava/lang/Object;Landroid/view/View;I)Z\n"
      "\n"
      "    move-result v0\n"
      "\n"
      "    if-eqz v0, :cond_maint_link\n"
      "\n"
      "    return-void\n"
      "\n"
      "    :cond_maint_link\n"
      "    const-string v0, \"view\"\n")

# 3. the version line: i0() builds "Version: x.y.z" and calls setText; wrap the text
p = root / "smali/g4/c0.smali"
s = p.read_text(encoding="utf-8")
anchor = ("    invoke-virtual {p1, v0}, Landroid/widget/TextView;->setText(Ljava/lang/CharSequence;)V\n"
          "\n"
          "    sget p1, Lb4/b;->b:I\n")
if s.count(anchor) != 1:
    sys.exit(f"smali/g4/c0.smali: version-label anchor not found exactly once (count={s.count(anchor)})")
s = s.replace(anchor,
      "    invoke-static {v0}, Lcom/orelax/maint/MaintProject;->versionLabel(Ljava/lang/CharSequence;)Ljava/lang/CharSequence;\n"
      "\n"
      "    move-result-object v0\n"
      "\n"
      "    invoke-virtual {p1, v0}, Landroid/widget/TextView;->setText(Ljava/lang/CharSequence;)V\n"
      "\n"
      "    sget p1, Lb4/b;->b:I\n")
p.write_text(s, encoding="utf-8")
print("patched smali/g4/c0.smali (version label)")
