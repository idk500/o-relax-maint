package com.orelax.maint;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.LocaleList;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Android 16 "Live Update" notification (id 47) shown while the sleep timer runs.
 * ColorOS 16 renders compliant Live Updates as 流体云 capsules. Compiles against
 * android-35; every API-36-only call is optional and guarded, and NOTHING in the
 * API-36 path may prevent the notification from being posted.
 *
 * Promotion (round 3, D4): the documented framework way on API 36.0 is the extras key
 * "android.requestPromotedOngoing" (Notification.EXTRA_REQUEST_PROMOTED_ONGOING and the
 * Builder setters were only made public in 36.1), so the request goes through the extras
 * Bundle; the 36.1 Builder methods are additionally applied when present (looked up by
 * name, parameter type String or CharSequence). Each step is logged into {@link #diag()}.
 */
public final class MaintLiveUpdate {
    private static final String CHANNEL = "com.coloros.relax.maint_live_channel";
    static final String ACTION_EXTEND = "com.orelax.maint.action.LIVE_EXTEND";
    static final String ACTION_STOP = "com.orelax.maint.action.LIVE_STOP";
    private static final int ID = 47;
    /** Documented value of Notification.EXTRA_REQUEST_PROMOTED_ONGOING (36.1). */
    private static final String REQUEST_PROMOTED_KEY = "android.requestPromotedOngoing";
    private static boolean sRegistered;
    private static BroadcastReceiver sReceiver;
    private static volatile String sTitle;
    private static final List<String> sDiag = new ArrayList<>();

    private MaintLiveUpdate() {}

    /** Current media title, fed from MediaSessionBridge (no extra smali hook needed). */
    public static void setTitle(String title) { sTitle = title; }

    /** Last Live Update step results, for the maintenance dialog's diagnostics copy. */
    public static String diag() {
        synchronized (sDiag) {
            return sDiag.isEmpty() ? "(no Live Update attempt yet)" : join(sDiag);
        }
    }

    private static void note(String s) {
        synchronized (sDiag) {
            sDiag.add(s);
            if (sDiag.size() > 12) sDiag.remove(0);
        }
        android.util.Log.i("OrelaxMaint", "LiveUpdate: " + s);
    }

    public static void onPlaybackUpdate(boolean playing) {
        if (Build.VERSION.SDK_INT < 36) return;
        Context c = MaintPrefs.app();
        if (c == null) return;
        if (!playing || !MaintTimer.active() || !MaintPrefs.liveUpdates()) {
            cancel();
            return;
        }
        post(c, true);
    }

    public static void cancel() {
        if (Build.VERSION.SDK_INT < 36) return;
        sHandler.removeCallbacks(sTick);
        Context c = MaintPrefs.app();
        if (c == null) return;
        try { nm(c).cancel(ID); } catch (Throwable ignored) {}
    }

    // The body text and short critical text carry a static "mm:ss left"; the chronometer
    // in the header runs by itself, so the card is re-posted once a minute to keep them in
    // step (seen on the realme: header 27:29 while the body still said 29:01).
    private static final android.os.Handler sHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private static final Runnable sTick = new Runnable() {
        @Override public void run() {
            Context c = MaintPrefs.app();
            if (c != null && MaintTimer.active() && MaintPrefs.liveUpdates()) post(c, false);
        }
    };

    /** Whether the system actually promoted notification 47 (FLAG_PROMOTED_ONGOING is set
     *  by NotificationManagerService, never visible on the client-side Notification). */
    private static boolean promotedBySystem(NotificationManager manager) {
        try {
            java.lang.reflect.Field f = Notification.class.getField("FLAG_PROMOTED_ONGOING");
            int flag = f.getInt(null);
            for (android.service.notification.StatusBarNotification sbn : manager.getActiveNotifications()) {
                if (sbn.getId() == ID) return (sbn.getNotification().flags & flag) != 0;
            }
        } catch (Throwable ignored) {}
        return false;
    }

    private static NotificationManager nm(Context c) {
        return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
    }

    /**
     * Action receiver. On API 36 it is registered (not exported) for the notification's
     * own PendingIntents. When the debug-log switch is on it is registered on every API
     * level AND exported, so `adb shell am broadcast -a …LIVE_EXTEND --ei extra_min N`
     * can drive the timer extension on an emulator or a test phone.
     */
    public static synchronized void ensureReceiver() {
        Context c = MaintPrefs.app();
        if (sRegistered || c == null) return;
        boolean debug = MaintPrefs.debugLog();
        if (Build.VERSION.SDK_INT < 36 && !debug) return;
        try {
            final BroadcastReceiver r = new BroadcastReceiver() {
                @Override public void onReceive(Context ctx, Intent intent) {
                    String a = intent == null ? null : intent.getAction();
                    if (ACTION_EXTEND.equals(a)) {
                        int minutes = 10;
                        try { minutes = intent.getIntExtra("extra_min", 10); } catch (Throwable ignored) {}
                        if (minutes < 1) minutes = 1;
                        MaintTimer.extend(minutes * 60 * 1000L);
                        if (Build.VERSION.SDK_INT >= 36 && MaintTimer.active()) post(ctx);
                        else cancel();
                    } else if (ACTION_STOP.equals(a)) {
                        try {
                            Intent i = new Intent("com.coloros.relax.ui.listen.LISTEN_ACTION");
                            i.putExtra("notify_type", "com.coloros.relax.notification.pause");
                            i.setPackage(ctx.getPackageName());
                            ctx.sendBroadcast(i);
                        } catch (Throwable ignored) {}
                        cancel();
                    }
                }
            };
            IntentFilter f = new IntentFilter();
            f.addAction(ACTION_EXTEND);
            f.addAction(ACTION_STOP);
            if (Build.VERSION.SDK_INT >= 33) {
                c.registerReceiver(r, f, debug ? 2 /* RECEIVER_EXPORTED */ : 4 /* RECEIVER_NOT_EXPORTED */);
            } else {
                c.registerReceiver(r, f);
            }
            sRegistered = true;
            sReceiver = r;
            MaintPrefs.log("live receiver registered (sdk=" + Build.VERSION.SDK_INT + ", exported=" + debug + ")");
        } catch (Throwable t) {
            MaintPrefs.log("live receiver register failed: " + t);
        }
    }

    /** Debug switch changed: re-register so the exported/all-API rule applies at once. */
    public static synchronized void restartReceiver() {
        if (sRegistered && sReceiver != null) {
            Context c = MaintPrefs.app();
            if (c != null) try { c.unregisterReceiver(sReceiver); } catch (Throwable ignored) {}
        }
        sRegistered = false;
        sReceiver = null;
        ensureReceiver();
    }

    private static boolean isZh() {
        try {
            Locale l = null;
            if (Build.VERSION.SDK_INT >= 24) {
                LocaleList ll = LocaleList.getDefault();
                if (!ll.isEmpty()) l = ll.get(0);
            }
            if (l == null) l = Locale.getDefault();
            return l.getLanguage().startsWith("zh");
        } catch (Throwable t) {
            return false;
        }
    }

    /** Renders the application icon (vector or bitmap) into a size×size ARGB bitmap.
     *  Also the MediaSession artwork: realme UI's media capsule shows a music-note
     *  placeholder when the session has no art. */
    public static Bitmap appIcon(Context c, int size) {
        try {
            Drawable d = c.getPackageManager().getApplicationIcon(c.getPackageName());
            Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(bmp);
            d.setBounds(0, 0, size, size);
            d.draw(cv);
            return bmp;
        } catch (Throwable t) {
            MaintPrefs.log("icon render failed: " + t);
            return null;
        }
    }

    private static void post(Context c) {
        post(c, true);
    }

    private static void post(Context c, boolean verbose) {
        try {
            ensureReceiver();
            NotificationManager manager = nm(c);
            if (manager.getNotificationChannel(CHANNEL) == null) {
                android.app.NotificationChannel ch =
                        new android.app.NotificationChannel(CHANNEL, "O Relax timer",
                                NotificationManager.IMPORTANCE_DEFAULT);
                ch.setShowBadge(false);
                manager.createNotificationChannel(ch);
            }
            boolean zh = isZh();
            long end = MaintTimer.remaining();
            String mmss = mmss(end);
            String body = zh ? "定时关闭 · 剩余 " + mmss : "Sleep timer · " + mmss + " left";
            String title = sTitle == null || sTitle.length() == 0 ? "O Relax" : sTitle;
            int icon = c.getResources().getIdentifier("appicon_relax", "mipmap", c.getPackageName());
            if (icon == 0) icon = android.R.drawable.ic_media_play;
            Notification.Builder b = new Notification.Builder(c, CHANNEL)
                    .setSmallIcon(icon)
                    .setContentTitle(title)
                    .setContentText(body)
                    .setSubText(zh ? "定时关闭" : "Sleep timer")
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setCategory("progress") // Notification.CATEGORY_PROGRESS value
                    .setShowWhen(true)
                    .setWhen(MaintTimer.endWall())
                    .setUsesChronometer(true)
                    .setChronometerCountDown(true);
            Bitmap large = appIcon(c, 128);
            if (large != null) b.setLargeIcon(large);
            if (verbose) {
                requestPromotion(b);
                shortCriticalText(b, mmss);
            } else {
                // minute re-post: same requests, no diag noise
                b.getExtras().putBoolean(REQUEST_PROMOTED_KEY, true);
                shortCriticalText(b, mmss);
            }
            PendingIntent pExtend = pi(c, ACTION_EXTEND, 1);
            PendingIntent pStop = pi(c, ACTION_STOP, 2);
            b.addAction(new Notification.Action.Builder(
                    android.graphics.drawable.Icon.createWithResource(c, icon),
                    zh ? "延长10分钟" : "+10 min", pExtend).build());
            b.addAction(new Notification.Action.Builder(
                    android.graphics.drawable.Icon.createWithResource(c, icon),
                    zh ? "停止" : "Stop", pStop).build());
            Notification n = b.build();
            manager.notify(ID, n);
            if (verbose) {
                note("posted id " + ID + " title=" + title + " when=" + n.when
                        + " promoted=" + promotedBySystem(manager));
            } else {
                MaintPrefs.log("LiveUpdate: re-posted, " + mmss + " left");
            }
            sHandler.removeCallbacks(sTick);
            sHandler.postDelayed(sTick, 60_000L);
        } catch (Throwable t) {
            note("post failed: " + t);
        }
    }

    /** Documented promotion request: the extras key (works on 36.0 and 36.1). */
    private static void requestPromotion(Notification.Builder b) {
        try {
            String key = REQUEST_PROMOTED_KEY;
            try {
                key = (String) Notification.class.getField("EXTRA_REQUEST_PROMOTED_ONGOING").get(null);
            } catch (Throwable ignored) {}
            b.getExtras().putBoolean(key, true);
            note("promotion extras key=" + key);
        } catch (Throwable t) {
            note("promotion extras failed: " + t);
        }
        try {
            Method m = Notification.Builder.class.getMethod("setRequestPromotedOngoing", boolean.class);
            m.invoke(b, true);
            note("setRequestPromotedOngoing ok");
        } catch (Throwable t) {
            note("setRequestPromotedOngoing unavailable (" + t.getClass().getSimpleName() + ")");
        }
    }

    /** 36.1 Builder method; accepted with a String or CharSequence parameter. */
    private static void shortCriticalText(Notification.Builder b, String text) {
        try {
            Method found = null;
            for (Method m : Notification.Builder.class.getMethods()) {
                if ("setShortCriticalText".equals(m.getName()) && m.getParameterTypes().length == 1) {
                    found = m;
                    break;
                }
            }
            if (found == null) {
                note("setShortCriticalText unavailable (chip falls back to when)");
                return;
            }
            Object arg = found.getParameterTypes()[0] == String.class ? (Object) text : (CharSequence) text;
            found.invoke(b, arg);
            note("setShortCriticalText ok (" + found.getParameterTypes()[0].getSimpleName() + ")");
        } catch (Throwable t) {
            note("setShortCriticalText failed: " + t);
        }
    }

    private static PendingIntent pi(Context c, String action, int req) {
        Intent i = new Intent(action).setPackage(c.getPackageName());
        return PendingIntent.getBroadcast(c, req, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String mmss(long ms) {
        long s = Math.max(0, ms / 1000);
        return s >= 3600 ? String.format("%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60)
                         : String.format("%02d:%02d", s / 60, s % 60);
    }

    private static String join(List<String> l) {
        StringBuilder sb = new StringBuilder();
        for (String s : l) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(s);
        }
        return sb.toString();
    }
}
