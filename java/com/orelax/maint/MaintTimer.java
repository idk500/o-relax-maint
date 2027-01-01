package com.orelax.maint;

import android.app.Notification;
import android.content.Context;
import android.os.SystemClock;

import java.lang.reflect.Method;

/**
 * Publishes the sleep-timer deadline for the notification countdown and the Live Update
 * capsule. Hooks (smali) in n4.b: i(J)=start, d()=cancel, g()=pause, h()=resume.
 * Holds a weak reference to the running timer so the Live Update "+10 min" action can
 * extend the REAL app timer, not just the display.
 *
 * Time bases: internal arithmetic uses SystemClock.elapsedRealtime() (monotonic), but
 * Notification.setWhen() expects epoch milliseconds (the framework converts it to the
 * chronometer base and the Live Update chip compares it against wall-clock time), so
 * {@link #endWall()} is what notification code must use.
 */
public final class MaintTimer {
    private static volatile long sEndElapsed;
    private static volatile Object sTimer;
    private static volatile long sBaseRemaining = -1;
    private static volatile long sStartElapsed;
    private static volatile boolean sRunning;
    /** Total duration the running timer was started with (what n4.b emits at the end). */
    private static volatile long sStartedTotal;
    /** The builder currently carries the countdown (so applyTo knows to clear it). */
    private static volatile boolean sChronoApplied;
    /** App icon used as the media notification's large icon (rendered once). */
    private static volatile android.graphics.drawable.Icon sLargeIcon;

    private MaintTimer() {}

    /** n4.b.i(J) hook — a new countdown started for durMs. */
    public static void onTimerStart(Object timer, long durMs) {
        sTimer = timer;
        sEndElapsed = SystemClock.elapsedRealtime() + durMs;
        sBaseRemaining = durMs;
        sStartElapsed = SystemClock.elapsedRealtime();
        sRunning = true;
        sStartedTotal = durMs;
        MaintPrefs.log("timer start +" + durMs + "ms");
        MaintLiveUpdate.ensureReceiver();
        refresh();
    }

    /** n4.b.d() hook. */
    public static void onTimerCancel() {
        sEndElapsed = 0;
        sRunning = false;
        sBaseRemaining = -1;
        sStartedTotal = 0;
        MaintPrefs.log("timer cancel");
        refresh();
    }

    /** n4.b.g() hook — countdown paused; freeze the display. */
    public static void onTimerPause() {
        if (sRunning && sBaseRemaining > 0) {
            long left = sEndElapsed - SystemClock.elapsedRealtime();
            if (left > 0) sBaseRemaining = left;
        }
        sRunning = false;
        MaintPrefs.log("timer pause");
        refresh();
    }

    /** n4.b.h() hook — countdown resumed with remainingMs. */
    public static void onTimerResume(long remainingMs) {
        sEndElapsed = SystemClock.elapsedRealtime() + remainingMs;
        sRunning = true;
        MaintPrefs.log("timer resume +" + remainingMs + "ms");
        refresh();
    }

    /** Deadline in SystemClock.elapsedRealtime() terms; <= now means no active timer. */
    public static long end() { return sEndElapsed; }

    /** Deadline in epoch milliseconds for Notification.setWhen(). */
    public static long endWall() { return System.currentTimeMillis() + remaining(); }

    public static boolean active() { return sEndElapsed > SystemClock.elapsedRealtime(); }

    /** Remaining milliseconds based on our own tracking (works while running or paused). */
    public static long remaining() {
        if (sBaseRemaining < 0) return 0;
        if (!sRunning) return sBaseRemaining;
        long left = sEndElapsed - SystemClock.elapsedRealtime();
        return Math.max(0, left);
    }

    /**
     * j4.i0.b4 hook (patch 0009): the fragment only stops playback when the emitted
     * total equals the UI-selected duration. This returns true when the tick equals the
     * total the running timer was actually started with — the case produced by
     * {@link #extend}. For an ordinary timer the original check already passed, so this
     * is never consulted; it cannot stop a timer that did not finish (n4.b emits once).
     */
    public static boolean isFinishTick(Long tick) {
        return tick != null && sStartedTotal > 0 && tick.longValue() == sStartedTotal;
    }

    /** Live Update action: extend the REAL timer by extraMs via the bound n4.b instance. */
    public static void extend(long extraMs) {
        Object t = sTimer;
        long rem = remaining();
        if (t == null || rem <= 0) return;
        try {
            Method m = t.getClass().getMethod("i", long.class);
            m.invoke(t, rem + extraMs);
            MaintPrefs.log("extended by " + extraMs + "ms");
            // the i(J) hook (onTimerStart) rebuilds the media notification, which also re-posts
            // the Live Update; no second refresh here
        } catch (Throwable e) {
            MaintPrefs.log("extend failed: " + e);
        }
    }

    /** Applies the countdown to a media notification builder (id 46). While a timer runs
     *  the builder shows a wall-clock countdown; once it ends the builder is returned to
     *  the app's original state (when hidden, no chronometer). The app icon is set as the
     *  large icon so the media notification carries the logo like the system media card. */
    public static void applyTo(Notification.Builder builder) {
        if (builder == null) return;
        try {
            if (sLargeIcon == null) {
                Context c = MaintPrefs.app();
                android.graphics.Bitmap bmp = c == null ? null : MaintLiveUpdate.appIcon(c, 128);
                if (bmp != null) sLargeIcon = android.graphics.drawable.Icon.createWithBitmap(bmp);
            }
            if (sLargeIcon != null) builder.setLargeIcon(sLargeIcon);
            if (active() && sRunning) {
                builder.setWhen(endWall())
                        .setShowWhen(true)
                        .setUsesChronometer(true)
                        .setChronometerCountDown(true);
                sChronoApplied = true;
            } else if (sChronoApplied) {
                // Finished, cancelled or PAUSED: a paused deadline keeps ticking in the
                // chronometer, so the countdown is hidden until the timer runs again.
                builder.setShowWhen(false)
                        .setUsesChronometer(false)
                        .setChronometerCountDown(false);
                sChronoApplied = false;
            }
        } catch (Throwable t) {
            MaintPrefs.log("applyTo failed: " + t);
        }
    }

    /** The app only rebuilds notification 46 on play/pause changes, so a timer that
     *  starts, ends, pauses or resumes through the UI would not update the countdown until
     *  the next such change. Rebuild it through the app's own P4 path. */
    private static void refresh() {
        MediaSessionBridge.refreshNotification();
    }
}
