package com.orelax.maint;

import android.net.Uri;
import android.util.Log;

import java.lang.ref.WeakReference;

/**
 * Wraps the listen page's media player (w3.d, the MediaPlayerManager living in
 * RelaxMediaPlayerService) so that a code-rendered scene can own the background surface.
 *
 * The page calls {@code play(MP4, request(uri, surface), …)} for whatever VIDEO resource
 * the current media carries. When the URI carries the {@code scene://} scheme the proxy
 * keeps the surface and hands it to {@link SceneRenderer} instead of the real player;
 * the page's MP4 pause (d) and resume (f) then go to the renderer, and every other call —
 * and every MP3 call — is forwarded unchanged, so video scenes, audio and the rest of the
 * framework behave exactly as before.
 *
 * The surface takes one producer at a time, and the page relies on the real player to
 * replace its previous video inside the play request. A scene request never reaches the
 * real player, so the proxy stops the previous video itself on the way in, and releases
 * the surface before handing it back on the way out.
 *
 * Installed by patches/0010, which wraps the player at the single point where the
 * service connection hands it to the listen page (j4.i0$o.onServiceConnected) and
 * passes the page itself along, so a scene can place its motif on the control button.
 * (Every w3/y3 type is written fully qualified: inside an implementor of w3.d
 * the simple name "b" resolves to the nested interface d.b, and y3.b collides anyway.)
 */
public final class ScenePlayer implements w3.d {
    private static final String TAG = "OrelaxMaint";

    private final w3.d real;
    private final SceneRenderer renderer;
    /** The listen page (j4.i0), held weakly: only used to read its view geometry. */
    private final WeakReference<Object> page;
    private boolean sceneActive;

    private ScenePlayer(w3.d real, SceneRenderer renderer, Object page) {
        this.real = real;
        this.renderer = renderer;
        this.page = new WeakReference<>(page);
    }

    /** Returns the wrapped player, or {@code real} unchanged when anything is off. */
    /** public: called from the patched smali class j4.i0$o (a different package). */
    public static w3.d wrap(w3.d real, Object page) {
        if (real == null || real instanceof ScenePlayer) return real;
        try {
            if (!MaintPrefs.scenesInject()) return real;
            SceneRenderer r = SceneRenderer.create();
            if (r == null) return real;
            return new ScenePlayer(real, r, page);
        } catch (Throwable t) {
            Log.w(TAG, "ScenePlayer wrap failed, using the original player", t);
            return real;
        }
    }

    private static boolean isSceneUri(Uri uri) {
        return uri != null && SceneRenderer.SCHEME.equals(uri.getScheme());
    }

    /** The real w3.b is R8-renamed (its constants are "f"/"g", not MP3/MP4), so the
     *  constants cannot be referenced by name; ordinal 1 is MP4 (see w3/b.smali clinit). */
    private static boolean isVideo(w3.b kind) {
        return kind != null && kind.ordinal() == 1;
    }

    /**
     * Where the prototype's motif goes: its ripples are centred on the play button and
     * sized by a box of min(330dp, 72% of the width). Returns {centreX, centreY, unit}
     * — the control button's centre as fractions of the background view (y from the
     * top) and one pixel of the prototype's 640px canvas in view pixels — or null when
     * the page's views cannot be found, in which case the renderer uses defaults.
     */
    private float[] anchor() {
        try {
            Object f = page.get();
            if (f == null) return null;
            // The bundled androidx Fragment is R8-renamed in this APK: getView() is R().
            Object v = Class.forName("androidx.fragment.app.Fragment").getMethod("R").invoke(f);
            android.view.View root = v instanceof android.view.View ? (android.view.View) v : null;
            if (root == null) return null;
            android.content.res.Resources res = root.getResources();
            String pkg = root.getContext().getPackageName();
            android.view.View button = root.findViewById(res.getIdentifier("button_control", "id", pkg));
            android.view.View bg = root.findViewById(res.getIdentifier("texture_view_video", "id", pkg));
            if (button == null || bg == null || bg.getWidth() == 0 || bg.getHeight() == 0) return null;
            int[] b = new int[2], t = new int[2];
            button.getLocationInWindow(b);
            bg.getLocationInWindow(t);
            float box = Math.min(Math.min(bg.getWidth(), bg.getHeight()) * 0.72f,
                    330f * res.getDisplayMetrics().density);
            return new float[]{
                    (b[0] + button.getWidth() * 0.5f - t[0]) / bg.getWidth(),
                    (b[1] + button.getHeight() * 0.5f - t[1]) / bg.getHeight(),
                    box / 640f};
        } catch (Throwable t) {
            return null;
        }
    }

    /**
     * Makes the real player's video decoders let go of the surface without taking the
     * player apart. z3.b keeps two MediaPlayers for seamless looping (a4.g -> a4.f[]);
     * "stop" only pauses them and they keep the surface, while the terminal release e()
     * drops the whole group, after which the page could never play video again — so the
     * original app never disconnects that surface. Detaching it here is harmless: the
     * next video request sets it again (a4.f.N -> setSurface). The field names are this
     * build's R8 names; a mismatch is logged and the renderer simply retries in vain.
     */
    private void detachVideoSurface(w3.d real) {
        try {
            Object group = field(real, "s", "a4.g");
            Object[] players = group == null ? null : (Object[]) field(group, "j", "[La4.f;");
            if (players == null) return;
            int detached = 0;
            for (Object player : players) {
                Object mp = player == null ? null : field(player, "k", "android.media.MediaPlayer");
                if (mp instanceof android.media.MediaPlayer) {
                    ((android.media.MediaPlayer) mp).setSurface(null);
                    detached++;
                }
            }
            Log.i(TAG, "scene: detached " + detached + " video player(s) from the surface");
        } catch (Throwable t) {
            Log.w(TAG, "detachVideoSurface failed", t);
        }
    }

    /** Value of a private field of {@code object}, or null when no class of it declares
     *  a field of that name whose type ends in {@code type}. */
    private static Object field(Object object, String name, String type) throws Exception {
        for (Class<?> c = object.getClass(); c != null; c = c.getSuperclass()) {
            java.lang.reflect.Field f;
            try {
                f = c.getDeclaredField(name);
            } catch (NoSuchFieldException e) {
                continue;
            }
            if (!f.getType().getName().endsWith(type)) return null;
            f.setAccessible(true);
            return f.get(object);
        }
        return null;
    }

    // ---- w3.d ----

    @Override
    public void b(w3.b kind, y3.b request, w3.d.b callback, String tag, float volume) {
        boolean scene = false;
        try {
            scene = isVideo(kind) && request != null && isSceneUri(request.b());
        } catch (Throwable ignored) {}
        if (scene) {
            // The previous video has to let go of the surface; the page would normally
            // let the real player replace it inside this very request. Stopping is not
            // enough — see detachVideoSurface.
            try { real.g(kind, tag); } catch (Throwable ignored) {}
            detachVideoSurface(real);
            stopScene();
            sceneActive = true;
            final float[] where = anchor();
            // The page drops its cover bitmap on the first-frame callback. MediaPlayer
            // needs hundreds of ms to prepare, so the callback naturally comes after the
            // cover (loaded asynchronously by Glide) has landed; a procedural frame is
            // instant, so the callback is held back until a frame is really on the
            // surface — which also covers the wait for the previous player to release it.
            renderer.play(request.a(), where, firstFrame(callback));
            Log.i(TAG, "scene: renderer started" + (where == null
                    ? " (page view not found, default anchor)"
                    : " around the control button, unit " + where[2]));
            return;
        }
        if (isVideo(kind)) stopScene();
        real.b(kind, request, callback, tag, volume);
    }

    /** The page's first-frame callback, plus the round-5 re-anchor schedule: the
     *  control button still animates when the play request arrives (the measured y
     *  drifted 0.655-0.666 between switches), so the motif is re-measured on the first
     *  frame, +500 ms and +1500 ms — main thread only, renderer reads on demand. */
    private Runnable firstFrame(final w3.d.b callback) {
        return new Runnable() {
            @Override public void run() {
                reAnchor();
                if (callback != null) {
                    try { callback.a(); } catch (Throwable ignored) {}
                }
                android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
                h.postDelayed(new Runnable() {
                    @Override public void run() { if (sceneActive) reAnchor(); }
                }, 500L);
                h.postDelayed(new Runnable() {
                    @Override public void run() { if (sceneActive) reAnchor(); }
                }, 1500L);
            }
        };
    }

    private void reAnchor() {
        try {
            float[] late = anchor();
            if (late != null) renderer.anchor(late);
        } catch (Throwable ignored) {}
    }

    @Override
    public void d(w3.b kind, String pauseTag) {
        if (isVideo(kind) && sceneActive) {
            renderer.pause();
            MaintPrefs.log("scene renderer paused");
            return;
        }
        real.d(kind, pauseTag);
    }

    @Override
    public void a(w3.b kind, float volume) {
        // Volume only (z3.b.Z -> a4.g.y): not a resume, whatever the name suggests.
        real.a(kind, volume);
    }

    @Override
    public void g(w3.b kind, String stopTag) {
        if (isVideo(kind)) stopScene();
        real.g(kind, stopTag);
    }

    @Override
    public void e(w3.b kind) {
        if (kind == null || isVideo(kind)) stopScene();
        real.e(kind);
    }

    @Override
    public boolean c(w3.b kind) {
        if (isVideo(kind) && sceneActive) return renderer.isPlaying();
        return real.c(kind);
    }

    @Override
    public void f(w3.b kind, boolean looping) {
        // This is the page's resume (z4 -> G4): a4.f.d() calls setSurface() + start() on
        // the real video players, which must stay detached while a scene owns the surface.
        if (isVideo(kind) && sceneActive) {
            renderer.resume();
            reAnchor();                       // the page may have re-laid its controls
            MaintPrefs.log("scene renderer resumed");
            return;
        }
        real.f(kind, looping);
    }

    @Override
    public void h(boolean looping) {
        real.h(looping);
    }

    private void stopScene() {
        if (!sceneActive) return;
        sceneActive = false;
        renderer.stop();
        Log.i(TAG, "scene: renderer stopped, surface released");
    }
}
