#!/usr/bin/env python3
"""Part 3: MediaSession + modern media notification + countdown + FGS fallback.
- j4/i0.P3: media channel -> com.coloros.relax.maint_media_channel, importance LOW (2).
- j4/i0.v3: session token on MediaStyle, session/metadata hook at method entry.
- j4/i0.P4: timer countdown + session playback update + Live Update refresh.
- j4/i0.K4: release session + cancel Live Update.
- RelaxMediaPlayerService: always startForeground (fallback notification), stopForeground REMOVE.
- n4.c: handle AUDIO_BECOMING_NOISY -> pause.
- j4.g: CAN_DUCK pauses when maint_duck_pause is enabled (default off).
- n4.b: timer hooks (start/cancel/pause/resume) -> MaintTimer.
- AndroidManifest.xml: POST_PROMOTED_NOTIFICATIONS permission (harmless below API 36).
Live Update posting itself lives in com.orelax.maint.MaintLiveUpdate (SDK>=36 only)."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])

def read_smali(p):
    return p.read_text(encoding="utf-8").replace("\\\n", "")

def method_slice(text, header):
    i = text.index(header)
    j = text.index("\n.end method", i)
    return i, j

def patch_method(path, header, pairs):
    s = read_smali(path)
    i, j = method_slice(s, header)
    body = s[i:j]
    for old, new in pairs:
        if body.count(old) != 1:
            sys.exit(f"{path.name} {header[:40]} anchor count={body.count(old)}: {old[:70]!r}")
        body = body.replace(old, new)
    path.write_text(s[:i] + body + s[j:], encoding="utf-8")
    print("patched", path.name, header[:44])

CH_OLD = '"com.coloros.relax.foreground_notification_channel_id"'
CH_NEW = '"com.coloros.relax.maint_media_channel"'

# ---- j4/i0.smali ----
p = root / "smali/j4/i0.smali"
s = read_smali(p)
i, j = method_slice(s, ".method private final P3(Landroid/content/Context;)V")
body = s[i:j]
old = (f"    const-string v2, {CH_OLD}\n\n    const/4 v3, 0x1\n\n    invoke-direct {{v0, v2, v1, v3}}, Landroid/app/NotificationChannel;-><init>(Ljava/lang/String;Ljava/lang/CharSequence;I)V")
if body.count(old) != 1: sys.exit(f"P3 anchor count={body.count(old)}")
body = body.replace(old, f"    const-string v2, {CH_NEW}\n\n    const/4 v3, 0x2\n\n    invoke-direct {{v0, v2, v1, v3}}, Landroid/app/NotificationChannel;-><init>(Ljava/lang/String;Ljava/lang/CharSequence;I)V")
p.write_text(s[:i] + body + s[j:], encoding="utf-8")
print("patched j4/i0 P3")

s = read_smali(p)
patch_method(p, ".method private final v3(Ljava/lang/String;Z)Landroid/app/Notification$Builder;", [
    (f"    const-string v5, {CH_OLD}\n", f"    const-string v5, {CH_NEW}\n"),
    ("    .locals 6\n",
     "    .locals 6\n\n"
     "    invoke-static {p1, p2}, Lcom/orelax/maint/MediaSessionBridge;->onNotificationBuildStart(Ljava/lang/String;Z)V\n"),
    ("    invoke-direct {p2}, Landroid/app/Notification$MediaStyle;-><init>()V\n",
     "    invoke-direct {p2}, Landroid/app/Notification$MediaStyle;-><init>()V\n\n"
     "    invoke-static {}, Lcom/orelax/maint/MediaSessionBridge;->getToken()Landroid/media/session/MediaSession$Token;\n\n"
     "    move-result-object v0\n\n"
     "    invoke-virtual {p2, v0}, Landroid/app/Notification$MediaStyle;->setMediaSession(Landroid/media/session/MediaSession$Token;)Landroid/app/Notification$MediaStyle;\n\n"
     "    move-result-object p2\n"),
    # Round 3: the FIRST notification is built here (J4 -> v3), not through P4, so a timer
    # that is already running at page creation (remembered duration) needs the countdown here.
    ("    invoke-static {p1, p2}, Lkotlin/jvm/internal/l;->d(Ljava/lang/Object;Ljava/lang/String;)V\n\n    return-object p1",
     "    invoke-static {p1, p2}, Lkotlin/jvm/internal/l;->d(Ljava/lang/Object;Ljava/lang/String;)V\n\n"
     "    invoke-static {p1}, Lcom/orelax/maint/MaintTimer;->applyTo(Landroid/app/Notification$Builder;)V\n\n"
     "    return-object p1"),
])

s = read_smali(p)
patch_method(p, ".method private final P4(ZLjava/lang/String;)V", [
    ("    :cond_1\n    invoke-direct {p0, p1, p2}, Lj4/i0;->R4(ZLjava/lang/String;)V\n",
     "    :cond_1\n"
     "    invoke-static {p0}, Lcom/orelax/maint/MediaSessionBridge;->onFragment(Ljava/lang/Object;)V\n\n"
     "    invoke-static {v1}, Lcom/orelax/maint/MaintTimer;->applyTo(Landroid/app/Notification$Builder;)V\n\n"
     "    invoke-static {p1, p2}, Lcom/orelax/maint/MediaSessionBridge;->onPlaybackUpdate(ZLjava/lang/String;)V\n\n"
     "    invoke-static {p1}, Lcom/orelax/maint/MaintLiveUpdate;->onPlaybackUpdate(Z)V\n\n"
     "    invoke-direct {p0, p1, p2}, Lj4/i0;->R4(ZLjava/lang/String;)V\n"),
])

s = read_smali(p)
patch_method(p, ".method private final K4(Landroid/content/Context;)V", [
    ("    :goto_0\n    const/4 p1, 0x0\n",
     "    :goto_0\n"
     "    invoke-static {}, Lcom/orelax/maint/MediaSessionBridge;->stop()V\n\n"
     "    invoke-static {}, Lcom/orelax/maint/MaintLiveUpdate;->cancel()V\n\n"
     "    const/4 p1, 0x0\n"),
])

# ---- RelaxMediaPlayerService ----
# Round 3 (D2): the fallback must be reached ONLY by a start_foreground command that
# carries no usable notification (extras == null, id == 0 or notification == null).
# The stop path must return right after stopSelf() instead of falling into the fallback.
p = root / "smali/com/coloros/mediaplayer/service/RelaxMediaPlayerService.smali"
s = read_smali(p)
patch_method(p, ".method public onStartCommand(Landroid/content/Intent;II)I", [
    ("    if-eqz p3, :cond_4\n\n    if-eqz p1, :cond_4\n",
     "    if-eqz p3, :cond_fgs\n\n    if-eqz p1, :cond_fgs\n"),
    # extras == null on start_foreground -> fallback instead of a bare return
    # (Android 12+ kills a service started with startForegroundService() that
    # never calls startForeground()).
    ("    if-nez p1, :cond_2\n\n    goto :goto_2\n",
     "    if-nez p1, :cond_2\n\n    goto :cond_fgs\n"),
    ("    invoke-virtual {p0, p3}, Landroid/app/Service;->stopSelf(I)V\n",
     "    invoke-virtual {p0, p3}, Landroid/app/Service;->stopSelf(I)V\n\n    goto :goto_2\n"),
    ("    :cond_4\n    :goto_2\n",
     "    :cond_fgs\n"
     "    invoke-static {p0}, Lcom/orelax/maint/FgsFallback;->startForeground(Landroid/app/Service;)V\n\n"
     "    goto :goto_2\n\n"
     "    :cond_4\n    :goto_2\n"),
    ("    const/4 p1, 0x1\n\n    invoke-virtual {p0, p1}, Landroid/app/Service;->stopForeground(Z)V\n",
     "    sget p1, Landroid/os/Build$VERSION;->SDK_INT:I\n\n"
     "    const/16 v0, 0x21\n\n"
     "    if-lt p1, v0, :cond_sfb\n\n"
     "    const/4 p1, 0x1\n\n"
     "    invoke-virtual {p0, p1}, Landroid/app/Service;->stopForeground(I)V\n\n"
     "    goto :goto_sfb\n\n"
     "    :cond_sfb\n"
     "    const/4 p1, 0x1\n\n"
     "    invoke-virtual {p0, p1}, Landroid/app/Service;->stopForeground(Z)V\n\n"
     "    :goto_sfb\n"),
])

# ---- n4/c.smali: AUDIO_BECOMING_NOISY -> pause ----
p = root / "smali/n4/c.smali"
s = read_smali(p)
patch_method(p, ".method public onReceive(Landroid/content/Context;Landroid/content/Intent;)V", [
    # Round 3 (D6): the first version inserted the noisy block at the end of the HEADSET_PLUG
    # branch, after its unconditional `goto :goto_4` — dead code. The action is now tested
    # first thing after `action` is resolved (v0); the handler sits right before the original
    # `:cond_6` (Bluetooth check) and ends with its own goto, so other actions keep their path.
    ("    :goto_0\n    const-string v1, \"android.intent.action.HEADSET_PLUG\"\n",
     "    :goto_0\n"
     "    const-string v1, \"android.media.AUDIO_BECOMING_NOISY\"\n\n"
     "    invoke-static {v0, v1}, Landroid/text/TextUtils;->equals(Ljava/lang/CharSequence;Ljava/lang/CharSequence;)Z\n\n"
     "    move-result v1\n\n"
     "    if-nez v1, :maint_noisy\n\n"
     "    const-string v1, \"android.intent.action.HEADSET_PLUG\"\n"),
    ("    :cond_6\n    const-string v1, \"android.bluetooth.headset.profile.action.CONNECTION_STATE_CHANGED\"\n",
     "    :maint_noisy\n"
     "    invoke-static {}, Lcom/orelax/maint/MaintPrefs;->logNoisy()V\n\n"
     "    const/4 v0, 0x0\n\n"
     "    const/4 v1, 0x0\n\n"
     "    iput-boolean v1, p0, Ln4/c;->a:Z\n\n"
     "    iget-boolean p1, p0, Ln4/c;->b:Z\n\n"
     "    if-nez p1, :cond_c\n\n"
     "    iget-object p1, p0, Ln4/c;->c:Lo4/k;\n\n"
     "    if-eqz p1, :goto_4\n\n"
     "    invoke-virtual {p1}, Lo4/k;->h()Landroidx/lifecycle/MutableLiveData;\n\n"
     "    move-result-object p1\n\n"
     "    if-eqz p1, :goto_4\n\n"
     "    sget-object v1, Ljava/lang/Boolean;->FALSE:Ljava/lang/Boolean;\n\n"
     "    invoke-virtual {p1, v1}, Landroidx/lifecycle/MutableLiveData;->postValue(Ljava/lang/Object;)V\n\n"
     "    goto :goto_4\n\n"
     "    :cond_6\n"
     "    const-string v1, \"android.bluetooth.headset.profile.action.CONNECTION_STATE_CHANGED\"\n"),
])

# ---- j4/g.smali: CAN_DUCK -> optional pause ----
p = root / "smali/j4/g.smali"
s = read_smali(p)
patch_method(p, ".method public onAudioFocusChange(I)V", [
    ("    if-eq p1, v1, :cond_0\n\n    goto :goto_1\n",
     "    if-eq p1, v1, :cond_0\n\n"
     "    const/4 v0, -0x3\n\n"
     "    if-eq p1, v0, :cond_duck\n\n"
     "    goto :goto_1\n\n"
     "    :cond_duck\n"
     "    invoke-static {}, Lcom/orelax/maint/MaintPrefs;->duckPause()Z\n\n"
     "    move-result v0\n\n"
     "    if-eqz v0, :goto_1\n\n"
     "    iput-boolean v1, p0, Lj4/g;->f:Z\n\n"
     "    goto :goto_0\n"),
])

# ---- n4/b.smali: timer hooks ----
p = root / "smali/n4/b.smali"
s = read_smali(p)
patch_method(p, ".method public final i(J)V", [
    ("    invoke-direct {p0, p1, p2, p1, p2}, Ln4/b;->j(JJ)V\n\n    return-void",
     "    invoke-direct {p0, p1, p2, p1, p2}, Ln4/b;->j(JJ)V\n\n"
     "    invoke-static {p0, p1, p2}, Lcom/orelax/maint/MaintTimer;->onTimerStart(Ljava/lang/Object;J)V\n\n"
     "    return-void\n"),
])
patch_method(p, ".method public final d()V", [
    ("    iput-object v1, p0, Ln4/b;->f:Luc/x1;\n\n    return-void",
     "    iput-object v1, p0, Ln4/b;->f:Luc/x1;\n\n"
     "    invoke-static {}, Lcom/orelax/maint/MaintTimer;->onTimerCancel()V\n\n"
     "    return-void\n"),
])
patch_method(p, ".method public final g()V", [
    ("    :cond_2\n    :goto_0\n    return-void",
     "    :cond_2\n    :goto_0\n"
     "    invoke-static {}, Lcom/orelax/maint/MaintTimer;->onTimerPause()V\n\n"
     "    return-void\n"),
])
patch_method(p, ".method public final h()Z", [
    ("    invoke-direct {p0, v2, v3, v0, v1}, Ln4/b;->j(JJ)V\n\n    const/4 v0, 0x1\n\n    return v0",
     "    invoke-direct {p0, v2, v3, v0, v1}, Ln4/b;->j(JJ)V\n\n"
     "    invoke-static {v2, v3}, Lcom/orelax/maint/MaintTimer;->onTimerResume(J)V\n\n"
     "    const/4 v0, 0x1\n\n    return v0\n"),
])

# ---- AndroidManifest.xml: POST_PROMOTED_NOTIFICATIONS ----
p = root / "AndroidManifest.xml"
s = p.read_text(encoding="utf-8")
old = '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>'
if s.count(old) != 1:
    sys.exit(f"manifest anchor count={s.count(old)}")
s = s.replace(old, old + '\n    <uses-permission android:name="android.permission.POST_PROMOTED_NOTIFICATIONS"/>')
p.write_text(s, encoding="utf-8")
print("patched AndroidManifest.xml")
