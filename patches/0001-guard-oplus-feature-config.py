#!/usr/bin/env python3
"""Patch: wrap the OplusFeatureConfigManager branch of z2.n.d(Context) in try/catch(Throwable).
On OPLUS ROMs behaviour is unchanged (the resource branch or the feature queries succeed);
on ROMs without com.oplus.content the method now defaults to 'phone' instead of crashing.
usage: python3 -I 0001-guard-oplus-feature-config.py <decoded-apk-dir>"""
import sys, pathlib
p = pathlib.Path(sys.argv[1]) / 'smali/z2/n.smali'
s = p.read_text(encoding='utf-8')
old_head = "    :cond_0\n    invoke-static {}, Lcom/oplus/content/OplusFeatureConfigManager;->getInstance()Lcom/oplus/content/OplusFeatureConfigManager;\n"
new_head = "    :cond_0\n    :try_start_0\n    invoke-static {}, Lcom/oplus/content/OplusFeatureConfigManager;->getInstance()Lcom/oplus/content/OplusFeatureConfigManager;\n"
old_tail = ("    :cond_2\n    const/4 v1, 0x0\n\n    :goto_0\n    sput-boolean v1, Lz2/n;->b:Z\n")
new_tail = ("    :cond_2\n    const/4 v1, 0x0\n\n    :try_end_0\n    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0\n\n"
            "    :goto_0\n    sput-boolean v1, Lz2/n;->b:Z\n")
old_ret = ("    invoke-virtual {p1, v0}, Landroidx/lifecycle/LiveData;->observeForever(Landroidx/lifecycle/Observer;)V\n\n    return-void\n.end method")
new_ret = ("    invoke-virtual {p1, v0}, Landroidx/lifecycle/LiveData;->observeForever(Landroidx/lifecycle/Observer;)V\n\n    return-void\n\n"
           "    :catch_0\n    move-exception v0\n\n    const/4 v1, 0x1\n\n    goto :goto_0\n.end method")
for o, n in ((old_head, new_head), (old_tail, new_tail), (old_ret, new_ret)):
    if s.count(o) != 1:
        sys.exit(f"anchor not found exactly once: {o[:60]!r} (count={s.count(o)})")
    s = s.replace(o, n)
p.write_text(s, encoding='utf-8')
print("patched", p)
