#!/usr/bin/env python3
"""Round 5 P2: serve the built-in catalog when a fresh install starts offline.

e4.s.a (the remote listen data source) is the single entry the repository uses to fetch
the catalog; the app calls it once per process when the listen page's data source is
first observed and never retries a failure. The hook hands the call to
com.orelax.maint.MaintCatalog.intercept first: for a fresh install (bizVersion 0) with
no network it parses the shipped asset through the app's own parse path (e4.s.g, so the
Dolby gating applies) and returns it like a network result. Null falls through.

Also copies the catalog assets (assets-src/catalog-*.json) into the decoded tree."""
import sys, pathlib, shutil
root = pathlib.Path(sys.argv[1])

p = root / "smali/e4/s.smali"
s = p.read_text(encoding="utf-8")
if "MaintCatalog;->intercept" in s:
    sys.exit("e4/s already patched (MaintCatalog intercept present)")
anchor = ("    invoke-static {}, Luc/d1;->b()Luc/g0;\n\n"
          "    move-result-object v0\n\n"
          "    new-instance v1, Le4/s$b;\n\n"
          "    const/4 v2, 0x0\n\n"
          "    invoke-direct {v1, p0, p1, v2}, Le4/s$b;-><init>(Le4/s;Le4/c;Lec/d;)V\n")
if s.count(anchor) != 1:
    sys.exit(f"e4/s anchor count={s.count(anchor)}")
# .locals 3 covers v0/v1; a null result falls through to the original body.
new = ("    iget-object v0, p0, Le4/s;->a:Landroid/content/Context;\n\n"
       "    invoke-static {v0, p0, p1, p2}, Lcom/orelax/maint/MaintCatalog;->intercept(Landroid/content/Context;Ljava/lang/Object;Ljava/lang/Object;Ljava/lang/Object;)Ljava/lang/Object;\n\n"
       "    move-result-object v0\n\n"
       "    if-eqz v0, :cond_maint_catalog\n\n"
       "    return-object v0\n\n"
       "    :cond_maint_catalog\n"
       ) + anchor
s = s.replace(anchor, new)
p.write_text(s, encoding="utf-8")
print("patched e4/s.smali a (builtin catalog intercept)")

# --- catalog assets into the APK ---
src = pathlib.Path(__file__).resolve().parent.parent / "assets-src"
dst = root / "assets/orelax"
dst.mkdir(parents=True, exist_ok=True)
for name in ("catalog-zh.json", "catalog-en.json"):
    f = src / name
    if not f.is_file():
        sys.exit(f"missing asset source {f}")
    shutil.copyfile(f, dst / name)
    print(f"asset: assets/orelax/{name} ({(dst / name).stat().st_size} bytes)")
