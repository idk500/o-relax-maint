#!/usr/bin/env python3
"""Part 1: OPLUS compatibility shims.
- c6/a.smali e(): widen `catch Exception` to `catch Throwable` (NoClassDefFoundError for
  com.oplus.content.OplusFeatureConfigManager / com.oplus.os.LinearmotorVibrator is an Error);
  the handler must read Throwable.getMessage, not Exception.getMessage, or the verifier rejects it.
  With e() returning null on AOSP, j()/k() short-circuit on the null vibrator and never touch
  WaveformEffect/HapticPlayer, so no further haptics guards are needed.
- g4/l0.smali m(): wrap startActivity(BROWSER_FILE) in try/catch Throwable (no file manager on AOSP).
Behaviour on OPLUS ROMs is unchanged: the guarded code runs exactly as before when the framework
classes exist."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])

def read_smali(path):
    # join baksmali backslash-continuations so anchors can use single-line text
    return path.read_text(encoding="utf-8").replace("\\\n", "")

def method_slice(text, header):
    i = text.index(header)
    j = text.index("\n.end method", i)
    return i, j

def must_count(s, needle, n=1):
    c = s.count(needle)
    if c != n:
        sys.exit(f"anchor count={c}, expected {n}: {needle[:80]!r}")

# --- c6/a.smali e() ---
p = root / "smali/c6/a.smali"
s = read_smali(p)
i, j = method_slice(s, ".method public static e(Landroid/content/Context;)Lcom/oplus/os/LinearmotorVibrator;")
body = s[i:j]
old_catch = ":try_end_0\n    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0"
must_count(body, old_catch)
body = body.replace(old_catch, ":try_end_0\n    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0")
old_msg = "invoke-virtual {p0}, Ljava/lang/Exception;->getMessage()Ljava/lang/String;"
must_count(body, old_msg)
body = body.replace(old_msg, "invoke-virtual {p0}, Ljava/lang/Throwable;->getMessage()Ljava/lang/String;")
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched", p)

# --- g4/l0.smali m() ---
p = root / "smali/g4/l0.smali"
s = read_smali(p)
i, j = method_slice(s, ".method private final m()V")
body = s[i:j]
old = ("    iget-object v0, p0, Lg4/l0;->a:Landroid/app/Activity;\n\n"
       "    invoke-virtual {v0, v1}, Landroid/app/Activity;->startActivity(Landroid/content/Intent;)V\n\n"
       "    return-void")
must_count(body, old)
new = ("    iget-object v0, p0, Lg4/l0;->a:Landroid/app/Activity;\n\n"
       "    :try_start_0\n"
       "    invoke-virtual {v0, v1}, Landroid/app/Activity;->startActivity(Landroid/content/Intent;)V\n"
       "    :try_end_0\n"
       "    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0\n\n"
       "    goto :goto_0\n\n"
       "    :catch_0\n"
       "    move-exception v0\n\n"
       "    const-string v1, \"PrivatePolicyUtil\"\n\n"
       "    const-string v2, \"jump to file manager error\"\n\n"
       "    invoke-static {v1, v2, v0}, Landroid/util/Log;->w(Ljava/lang/String;Ljava/lang/String;Ljava/lang/Throwable;)I\n\n"
       "    :goto_0\n"
       "    return-void")
body = body.replace(old, new)
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched", p)
