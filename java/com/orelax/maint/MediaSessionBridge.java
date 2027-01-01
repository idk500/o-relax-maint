package com.orelax.maint;

import android.content.Context;
import android.content.Intent;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.SystemClock;

import java.lang.ref.WeakReference;

/**
 * Framework MediaSession bridged onto the app's existing play/pause broadcast flow.
 * Gives the system a real media surface (lock screen, headset controls, ColorOS 16
 * Fluid Cloud) which the original app never had. Created lazily on first notification.
 */
public final class MediaSessionBridge {
    private static MediaSession sSession;
    private static String sTitle;
    private static boolean sPlaying;
    private static boolean sStopped;
    /** Listen fragment (j4.i0) whose P4() rebuilds and posts the media notification. */
    private static volatile WeakReference<Object> sFragment = new WeakReference<>(null);
    /** Session artwork (the app icon), rendered once. */
    private static android.graphics.Bitmap sArt;

    private MediaSessionBridge() {}

    /** P4 hook: remember the fragment so an extended timer can refresh notification 46. */
    public static void onFragment(Object fragment) {
        if (fragment != null) sFragment = new WeakReference<>(fragment);
    }

    /**
     * Re-posts the media notification through the app's own P4(playing, null) path, so the
     * countdown `when` follows a timer that was restarted by MaintTimer.extend(). Runs on
     * the main thread; a no-op once the page tore the notification down (stop()).
     */
    public static void refreshNotification() {
        final Object f = sFragment.get();
        if (f == null || sStopped || sSession == null) return;
        new android.os.Handler(android.os.Looper.getMainLooper()).post(new Runnable() {
            @Override public void run() {
                try {
                    java.lang.reflect.Method m = f.getClass().getDeclaredMethod("P4", boolean.class, String.class);
                    m.setAccessible(true);
                    m.invoke(f, sPlaying, (Object) null);
                    MaintPrefs.log("media notification refreshed after timer change");
                } catch (Throwable t) {
                    MaintPrefs.log("refreshNotification failed: " + t);
                }
            }
        });
    }

    /** Token for Notification.MediaStyle.setMediaSession; null until started. */
    public static synchronized MediaSession.Token getToken() {
        return sSession == null ? null : sSession.getSessionToken();
    }

    /** Last playback state published to the session (for the Live Update switch). */
    public static boolean lastPlaying() { return sPlaying; }

    /** Called at the top of the notification builder method (j4/i0.v3). */
    public static synchronized void onNotificationBuildStart(String title, boolean playing) {
        ensure();
        if (title != null) MaintLiveUpdate.setTitle(title);
        if (sSession == null) return;
        if (title != null) sTitle = title;
        publish(playing);
    }

    /** Called from the notification update path (j4/i0.P4). */
    public static synchronized void onPlaybackUpdate(boolean playing, String title) {
        ensure();
        if (title != null) MaintLiveUpdate.setTitle(title);
        if (sSession == null) return;
        if (title != null) sTitle = title;
        publish(playing);
    }

    /** Called when the listen page tears the notification down (j4/i0.K4). */
    public static synchronized void stop() {
        if (sSession != null) {
            try { sSession.setActive(false); sSession.release(); } catch (Throwable ignored) {}
            sSession = null;
            sStopped = true;
        }
    }

    private static void ensure() {
        if (sSession != null) { sStopped = false; return; }
        Context c = MaintPrefs.app();
        if (c == null) return;
        try {
            MediaSession s = new MediaSession(c, "O Relax");
            s.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
            s.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { send("com.coloros.relax.notification.play"); }
                @Override public void onPause() { send("com.coloros.relax.notification.pause"); }
                @Override public void onStop() { send("com.coloros.relax.notification.pause"); }
            });
            s.setActive(true);
            sSession = s;
            MaintPrefs.log("MediaSession created");
        } catch (Throwable t) {
            MaintPrefs.log("MediaSession create failed: " + t);
            sSession = null;
        }
    }

    private static void publish(boolean playing) {
        MediaSession s = sSession;
        if (s == null) return;
        sPlaying = playing;
        try {
            PlaybackState.Builder b = new PlaybackState.Builder()
                    .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE
                            | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
                    .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                            0, 0f, SystemClock.elapsedRealtime());
            s.setPlaybackState(b.build());
            MediaMetadata.Builder m = new MediaMetadata.Builder();
            if (sTitle != null) m.putString(MediaMetadata.METADATA_KEY_TITLE, sTitle);
            m.putString(MediaMetadata.METADATA_KEY_ARTIST, "O Relax");
            // Artwork: realme UI's status-bar media capsule and the system media card show a
            // music-note placeholder when the session has none (seen on the GT Neo5).
            if (sArt == null) sArt = MaintLiveUpdate.appIcon(MaintPrefs.app(), 256);
            if (sArt != null) {
                m.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, sArt);
                m.putBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON, sArt);
            }
            s.setMetadata(m.build());
        } catch (Throwable t) {
            MaintPrefs.log("publish failed: " + t);
        }
    }

    /** Reuses the app's own LISTEN_ACTION broadcast so the fragment handles it natively. */
    private static void send(String type) {
        Context c = MaintPrefs.app();
        if (c == null) return;
        try {
            Intent i = new Intent("com.coloros.relax.ui.listen.LISTEN_ACTION");
            i.putExtra("notify_type", type);
            i.setPackage(c.getPackageName());
            c.sendBroadcast(i);
            MaintPrefs.log("session callback -> " + type);
        } catch (Throwable t) {
            MaintPrefs.log("send failed: " + t);
        }
    }
}
