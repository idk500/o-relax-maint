package com.orelax.maint;

import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLSurface;
import android.opengl.GLES20;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Message;
import android.util.Log;
import android.view.Surface;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Procedural backdrop for a code-rendered scene, drawn onto the listen page's own
 * Surface — the one the original app hands to MediaPlayer for its MP4 backgrounds.
 *
 * The Surface belongs to a TextureView that is connected on another thread, so a CPU
 * canvas cannot lock it (IllegalArgumentException); frames are rendered with EGL +
 * OpenGL ES 2.0 instead, which is the right tool for procedural scenes anyway: the
 * picture is a full-screen quad and a fragment shader. (patches/0011 gives that
 * Surface its buffer size — without it the producer inherits a 1x1 default.)
 *
 * The Surface takes one producer at a time. The old video player lets go of it
 * asynchronously (its decoder is torn down on another thread), so play() keeps retrying
 * eglCreateWindowSurface for a few seconds; and stop() destroys the EGL surface at once
 * so that the real player can take the Surface back when the user moves to a video scene.
 *
 * First scene: 青松古刹 (bpm-noise-lab "zen-sky") — near-black teal, a breathing
 * celadon glow and three expanding rings around the control button plus one still
 * ring, i.e. the motif of the Web Audio prototype's 640px canvas. Every visual
 * constant is a parameter (round 5: the user tunes them via the maintenance dialog's
 * parameter lab; MaintPrefs.sceneParams() supplies the current values, defaults are the
 * prototype's).
 *
 * The draw loop runs on a dedicated handler thread at ~30 fps, paused/resumed through
 * the player proxy and torn down on release. Everything is wrapped: nothing here may
 * crash the listen page.
 */
final class SceneRenderer {
    private static final String TAG = "OrelaxMaint";
    /** Scheme of the URI a scene's VIDEO resource points at (see ScenePlayer). */
    static final String SCHEME = "scene";
    /** How long play() keeps trying to connect to the Surface while the old player
     *  still holds it (observed: up to ~1 s after the page switched media). */
    private static final int CONNECT_ATTEMPTS = 40;
    private static final long CONNECT_INTERVAL_MS = 100;
    /** Upper bound on how long stop() may hold the calling (main) thread. */
    private static final long STOP_WAIT_MS = 300;
    /** The one active renderer (for the parameter lab and the diagnostics). */
    private static volatile SceneRenderer sActive;

    private static final String VERTEX_SHADER =
            "attribute vec4 aPosition;\n"
          + "void main() {\n"
          + "  gl_Position = aPosition;\n"
          + "}\n";

    // Port of the prototype's drawBackground() for theme-zen-sky. All radii are in
    // pixels of its 640px canvas; `u` (unit * scale) maps them onto the view. `centre`
    // is the ring centre in viewport pixels, OpenGL convention (y up), computed per
    // frame from the anchor plus the centreDx/centreDy offsets.
    private static final String FRAGMENT_SHADER =
            "#ifdef GL_FRAGMENT_PRECISION_HIGH\n"
          + "precision highp float;\n"
          + "#else\n"
          + "precision mediump float;\n"
          + "#endif\n"
          + "uniform float t;\n"
          + "uniform float breathe;\n"
          + "uniform vec2 centre;\n"
          + "uniform float u;\n"
          + "uniform vec4 ringA;    // inner, travel, width(line), alpha\n"
          + "uniform vec4 ringB;    // stillRadius, stillWidth(line), stillAlpha, rate\n"
          + "uniform vec4 glowA;    // glowInner, glowOuter, glowBreathe, glowPad\n"
          + "uniform vec4 glowB;    // glowAlpha, glowDepth, 0, 0\n"
          + "uniform vec3 colBg;\n"
          + "uniform vec3 colAccent;\n"
          + "uniform vec3 colStill;\n"
          + "void main() {\n"
          + "  float d = length(gl_FragCoord.xy - centre);\n"
          + "  vec3 col = colBg;\n"
          + "  // breathing radial glow: createRadialGradient(glowInner, outer + pad)\n"
          + "  float inner = glowA.x * u;\n"
          + "  float outer = (glowA.y + breathe * glowA.z + glowA.w) * u;\n"
          + "  float k = clamp((d - inner) / max(outer - inner, 1.0), 0.0, 1.0);\n"
          + "  col = mix(col, colAccent, (glowB.x + breathe * glowB.y) * (1.0 - k));\n"
          + "  // three expanding rings, a third of a cycle apart (青瓷水墨涟漪)\n"
          + "  float aa = 1.0 * u;\n"
          + "  for (int i = 0; i < 3; i++) {\n"
          + "    float rp = fract(t * ringB.w + float(i) / 3.0);\n"
          + "    float rr = (ringA.x + rp * ringA.y) * u;\n"
          + "    float w = ringA.z * 0.5 * u;              // line width -> half width\n"
          + "    float ring = 1.0 - smoothstep(w, w + aa, abs(d - rr));\n"
          + "    col = mix(col, colAccent, ring * (1.0 - rp) * ringA.w);\n"
          + "  }\n"
          + "  // one still ring\n"
          + "  float rs = ringB.x * u;\n"
          + "  float ws = ringB.y * 0.5 * u;\n"
          + "  float still = 1.0 - smoothstep(ws, ws + aa, abs(d - rs));\n"
          + "  col = mix(col, colStill, still * ringB.z);\n"
          + "  gl_FragColor = vec4(col, 1.0);\n"
          + "}\n";

    private static final float[] QUAD = {
            -1f, -1f, 1f, -1f, -1f, 1f, 1f, 1f,
    };

    /** The visual parameters, in canvas-pixel semantics (defaults = the prototype). */
    static final class Params {
        float ringInner = 128, ringTravel = 140, ringWidth = 2.2f, ringAlpha = 0.42f;
        float stillRadius = 146, stillWidth = 2.0f, stillAlpha = 0.35f;
        float glowInner = 70, glowOuter = 160, glowBreathe = 68, glowPad = 48;
        float glowAlpha = 0.14f, glowDepth = 0.18f;
        float rate = 0.25f, scale = 1f, centreDx = 0, centreDy = 0;
        float[] bg = {1 / 255f, 17 / 255f, 16 / 255f};
        float[] accent = {94 / 255f, 234 / 255f, 212 / 255f};
        float[] still = {226 / 255f, 232 / 255f, 240 / 255f};
    }

    private final HandlerThread thread;
    private final Handler handler;
    private final Handler mainHandler = new Handler(android.os.Looper.getMainLooper());
    private final FloatBuffer vertices = ByteBuffer.allocateDirect(QUAD.length * 4)
            .order(ByteOrder.nativeOrder()).asFloatBuffer();

    // GL state, valid only on the render thread between setupGl and releaseGl.
    private EGLDisplay eglDisplay = EGL14.EGL_NO_DISPLAY;
    private EGLContext eglContext = EGL14.EGL_NO_CONTEXT;
    private EGLSurface eglSurface = EGL14.EGL_NO_SURFACE;
    private int program, aPosition, uT, uBreathe, uCentre, uUnit;
    private int uRingA, uRingB, uGlowA, uGlowB, uColBg, uColAccent, uColStill;
    private boolean glReady;

    private Surface surface;
    private long startMs;
    private boolean running;
    /** Bumped by every play()/stop(); a connect retry loop of an older request gives up. */
    private volatile int generation;
    // Geometry handed over by play(): ring centre as fractions of the view (y from the
    // top) and the prototype-canvas scale in view pixels; null = centred, width-derived.
    private volatile float[] anchor;
    private volatile Params params = new Params();
    // Render thread only: the page's first-frame callback, fired once a frame is on the Surface.
    private Runnable onFirstFrame;
    private boolean firstFramePending;
    // Frame-time statistics (render thread only), reported every ~5 s.
    private final float[] frameMs = new float[150];
    private int frameCount;
    private long lastStatMs;
    private volatile String fpsDiag = "no frames yet";

    private SceneRenderer() {
        thread = new HandlerThread("SceneRenderer");
        thread.start();
        handler = new Handler(thread.getLooper(), new Handler.Callback() {
            @Override public boolean handleMessage(Message m) {
                if (!running || surface == null) return true;
                drawFrame();
                handler.sendEmptyMessageDelayed(0, 33);
                return true;
            }
        });
        vertices.put(QUAD).position(0);
    }

    static SceneRenderer create() {
        try {
            SceneRenderer r = new SceneRenderer();
            sActive = r;
            return r;
        } catch (Throwable t) {
            Log.w(TAG, "SceneRenderer create failed", t);
            return null;
        }
    }

    /** The parameter lab applies a JSON here; the next frame uses it. */
    static void applyParams(String json) {
        SceneRenderer r = sActive;
        if (r != null) r.updateParams(json);
    }

    /** One line for MaintPrefs.diagnostics(). */
    static String fpsDiag() {
        SceneRenderer r = sActive;
        return r == null ? "inactive" : r.fpsDiag;
    }

    private void updateParams(String json) {
        Params p = MaintPrefs.sceneParams(json);
        if (p != null) {
            params = p;
            Log.i(TAG, "scene params applied: rate " + p.rate + ", scale " + p.scale
                    + ", ringWidth " + p.ringWidth);
        }
    }

    /**
     * Starts (or restarts) drawing onto {@code s}, retrying the connection while the
     * previous video player is still releasing the Surface.
     *
     * @param anchor {centreX, centreY, unit}: the ring centre as fractions of the view,
     *        x from the left and y from the top, and the size of one pixel of the
     *        prototype's canvas in view pixels; {@code null} centres the motif and
     *        scales it from the view's short side.
     * @param onFirstFrame run on the main thread once the first frame has been drawn
     *        (the page drops its cover bitmap there); not run when the Surface never
     *        became available, so the cover stays as the fallback.
     */
    void play(final Surface s, final float[] anchor, final Runnable onFirstFrame) {
        this.anchor = anchor;
        handler.post(new Runnable() {
            @Override public void run() {
                final int gen = ++generation;
                try {
                    SceneRenderer.this.onFirstFrame = onFirstFrame;
                    updateParams(MaintPrefs.sceneParamsJson());
                    if (surface != s || !glReady) {
                        releaseGl();
                        surface = s;
                        if (!setupGl(gen)) return;
                    }
                    startMs = System.currentTimeMillis();
                    running = true;
                    firstFramePending = true;
                    handler.removeMessages(0);
                    handler.sendEmptyMessage(0);
                } catch (Throwable t) {
                    Log.w(TAG, "SceneRenderer play failed", t);
                }
            }
        });
    }

    /** Moves the motif once the page has been laid out (see {@link #play}). */
    void anchor(float[] anchor) {
        this.anchor = anchor;
    }

    /** Freezes the current frame; the Surface stays ours (resume() continues). */
    void pause() {
        handler.post(new Runnable() {
            @Override public void run() {
                running = false;
                handler.removeMessages(0);
            }
        });
    }

    void resume() {
        handler.post(new Runnable() {
            @Override public void run() {
                if (running || surface == null || !glReady) return;
                running = true;
                handler.removeMessages(0);
                handler.sendEmptyMessage(0);
            }
        });
    }

    /**
     * Stops drawing and disconnects from the Surface so another producer (the real
     * video player) can connect. Waits briefly for the render thread to let go, since
     * the caller hands the Surface on immediately afterwards.
     */
    void stop() {
        ++generation;   // aborts a connect retry loop in progress
        final CountDownLatch done = new CountDownLatch(1);
        handler.post(new Runnable() {
            @Override public void run() {
                try {
                    running = false;
                    handler.removeMessages(0);
                    releaseGl();
                    surface = null;
                } finally {
                    done.countDown();
                }
            }
        });
        try {
            done.await(STOP_WAIT_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    void release() {
        handler.post(new Runnable() {
            @Override public void run() {
                running = false;
                handler.removeMessages(0);
                releaseGl();
                surface = null;
                thread.quitSafely();
            }
        });
        if (sActive == this) sActive = null;
    }

    boolean isPlaying() {
        return running;
    }

    // ---- EGL ----

    private boolean setupGl(int gen) {
        Surface s = surface;
        if (s == null || !s.isValid()) return false;
        eglDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        if (eglDisplay == EGL14.EGL_NO_DISPLAY) return fail("no display");
        int[] ver = new int[2];
        if (!EGL14.eglInitialize(eglDisplay, ver, 0, ver, 1)) return fail("eglInitialize " + EGL14.eglGetError());
        int[] attribs = {EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8,
                EGL14.EGL_ALPHA_SIZE, 8, EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT,
                EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT, EGL14.EGL_NONE};
        EGLConfig[] configs = new EGLConfig[1];
        int[] n = new int[1];
        if (!EGL14.eglChooseConfig(eglDisplay, attribs, 0, configs, 0, 1, n, 0) || n[0] < 1) return fail("no config");
        int[] ctxAttribs = {EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE};
        eglContext = EGL14.eglCreateContext(eglDisplay, configs[0], EGL14.EGL_NO_CONTEXT, ctxAttribs, 0);
        if (eglContext == EGL14.EGL_NO_CONTEXT) return fail("no context " + EGL14.eglGetError());
        int[] surfAttribs = {EGL14.EGL_NONE};
        // EGL_BAD_ALLOC (12291) while another producer — the previous video's decoder, or
        // the view briefly reconnecting its texture after a reset — still holds the Surface.
        for (int attempt = 1; ; attempt++) {
            eglSurface = EGL14.eglCreateWindowSurface(eglDisplay, configs[0], s, surfAttribs, 0);
            if (eglSurface != EGL14.EGL_NO_SURFACE) break;
            int err = EGL14.eglGetError();
            if (attempt == 1 || attempt % 10 == 0) Log.i(TAG, "eglCreateWindowSurface attempt " + attempt + " failed: " + err);
            if (attempt >= CONNECT_ATTEMPTS || generation != gen || !s.isValid()) {
                return fail("no window surface after " + attempt + " attempts, last error " + err);
            }
            try { Thread.sleep(CONNECT_INTERVAL_MS); } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return fail("interrupted");
            }
        }
        if (!EGL14.eglMakeCurrent(eglDisplay, eglSurface, eglSurface, eglContext)) return fail("makeCurrent " + EGL14.eglGetError());
        EGL14.eglSwapInterval(eglDisplay, 1);
        program = buildProgram(VERTEX_SHADER, FRAGMENT_SHADER);
        if (program == 0) return fail("program");
        aPosition = GLES20.glGetAttribLocation(program, "aPosition");
        uT = GLES20.glGetUniformLocation(program, "t");
        uBreathe = GLES20.glGetUniformLocation(program, "breathe");
        uCentre = GLES20.glGetUniformLocation(program, "centre");
        uUnit = GLES20.glGetUniformLocation(program, "u");
        uRingA = GLES20.glGetUniformLocation(program, "ringA");
        uRingB = GLES20.glGetUniformLocation(program, "ringB");
        uGlowA = GLES20.glGetUniformLocation(program, "glowA");
        uGlowB = GLES20.glGetUniformLocation(program, "glowB");
        uColBg = GLES20.glGetUniformLocation(program, "colBg");
        uColAccent = GLES20.glGetUniformLocation(program, "colAccent");
        uColStill = GLES20.glGetUniformLocation(program, "colStill");
        glReady = true;
        int[] w = new int[1], h = new int[1];
        EGL14.eglQuerySurface(eglDisplay, eglSurface, EGL14.EGL_WIDTH, w, 0);
        EGL14.eglQuerySurface(eglDisplay, eglSurface, EGL14.EGL_HEIGHT, h, 0);
        float[] a = anchor;
        Log.i(TAG, "SceneRenderer: EGL ready, surface " + w[0] + "x" + h[0]
                + (a == null ? ", default anchor" : ", anchor " + a[0] + "," + a[1] + " unit " + a[2]));
        lastStatMs = System.currentTimeMillis();
        frameCount = 0;
        return true;
    }

    private boolean fail(String why) {
        Log.w(TAG, "SceneRenderer setup failed: " + why);
        releaseGl();
        return false;
    }

    private void releaseGl() {
        glReady = false;
        try {
            if (eglDisplay != EGL14.EGL_NO_DISPLAY) {
                EGL14.eglMakeCurrent(eglDisplay, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
                if (eglSurface != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(eglDisplay, eglSurface);
                if (eglContext != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(eglDisplay, eglContext);
                EGL14.eglReleaseThread();
                EGL14.eglTerminate(eglDisplay);
            }
        } catch (Throwable t) {
            Log.w(TAG, "SceneRenderer EGL release failed", t);
        }
        eglDisplay = EGL14.EGL_NO_DISPLAY;
        eglContext = EGL14.EGL_NO_CONTEXT;
        eglSurface = EGL14.EGL_NO_SURFACE;
    }

    private void drawFrame() {
        try {
            if (!glReady || eglSurface == EGL14.EGL_NO_SURFACE) return;
            long frameStart = System.currentTimeMillis();
            if (!EGL14.eglMakeCurrent(eglDisplay, eglSurface, eglSurface, eglContext)) return;
            int[] w = new int[1], h = new int[1];
            EGL14.eglQuerySurface(eglDisplay, eglSurface, EGL14.EGL_WIDTH, w, 0);
            EGL14.eglQuerySurface(eglDisplay, eglSurface, EGL14.EGL_HEIGHT, h, 0);
            float t = (System.currentTimeMillis() - startMs) * 0.001f;
            // Playing: breathe follows the pad LFO (0.25 Hz default = 2 * rate), 0.28..1.
            Params p = params;
            float breathe = 0.64f + 0.36f * (float) Math.sin(t * p.rate * 6.2832f);

            float cx, cy, unit;
            float[] a = anchor;
            if (a != null && a.length == 3) {
                cx = a[0] * w[0];
                cy = (1f - a[1]) * h[0];          // the surface shows as drawn, y up
                unit = a[2];
            } else {
                cx = w[0] * 0.5f;
                cy = h[0] * 0.5f;
                unit = Math.min(w[0], h[0]) * 0.72f / 640f;
            }
            cx += p.centreDx * unit * p.scale;    // canvas-px offsets, y down on screen
            cy -= p.centreDy * unit * p.scale;
            float u = unit * p.scale;

            GLES20.glViewport(0, 0, w[0], h[0]);
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
            GLES20.glUseProgram(program);
            GLES20.glUniform1f(uT, t);
            GLES20.glUniform1f(uBreathe, breathe);
            GLES20.glUniform2f(uCentre, cx, cy);
            GLES20.glUniform1f(uUnit, u);
            GLES20.glUniform4f(uRingA, p.ringInner, p.ringTravel, p.ringWidth, p.ringAlpha);
            GLES20.glUniform4f(uRingB, p.stillRadius, p.stillWidth, p.stillAlpha, p.rate);
            GLES20.glUniform4f(uGlowA, p.glowInner, p.glowOuter, p.glowBreathe, p.glowPad);
            GLES20.glUniform4f(uGlowB, p.glowAlpha, p.glowDepth, 0f, 0f);
            GLES20.glUniform3f(uColBg, p.bg[0], p.bg[1], p.bg[2]);
            GLES20.glUniform3f(uColAccent, p.accent[0], p.accent[1], p.accent[2]);
            GLES20.glUniform3f(uColStill, p.still[0], p.still[1], p.still[2]);
            GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, 0);
            GLES20.glVertexAttribPointer(aPosition, 2, GLES20.GL_FLOAT, false, 0, vertices);
            GLES20.glEnableVertexAttribArray(aPosition);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            GLES20.glDisableVertexAttribArray(aPosition);
            if (!EGL14.eglSwapBuffers(eglDisplay, eglSurface)) return;
            if (firstFramePending) {
                firstFramePending = false;
                final Runnable cb = onFirstFrame;
                if (cb != null) mainHandler.post(new Runnable() {
                    @Override public void run() {
                        try { cb.run(); } catch (Throwable ignored) {}
                    }
                });
            }
            recordFrame(frameStart);
        } catch (Throwable t) {
            Log.w(TAG, "SceneRenderer frame failed", t);
        }
    }

    /** Rolling frame-time statistics, logged and published every ~5 s. */
    private void recordFrame(long frameStart) {
        float ms = System.currentTimeMillis() - frameStart;
        frameMs[(int) (frameCount % frameMs.length)] = ms;
        frameCount++;
        long now = System.currentTimeMillis();
        if (now - lastStatMs < 5000) return;
        lastStatMs = now;
        int n = Math.min(frameCount, frameMs.length);
        if (n == 0) return;
        float[] copy = Arrays.copyOf(frameMs, n);
        Arrays.sort(copy);
        float avg = 0;
        for (float v : copy) avg += v;
        avg /= n;
        float p95 = copy[Math.max(0, (int) (n * 0.95f) - 1)];
        int fps = avg <= 0 ? 0 : (int) (1000f / avg);
        fpsDiag = "avg " + String.format("%.1f", avg) + "ms, p95 " + String.format("%.1f", p95)
                + "ms, ~" + fps + " fps (" + n + " frames)";
        Log.i(TAG, "scene fps: " + fpsDiag);
    }

    private static int buildProgram(String vs, String fs) {
        int v = compile(GLES20.GL_VERTEX_SHADER, vs);
        int f = compile(GLES20.GL_FRAGMENT_SHADER, fs);
        if (v == 0 || f == 0) return 0;
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, v);
        GLES20.glAttachShader(p, f);
        GLES20.glLinkProgram(p);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) {
            Log.w(TAG, "SceneRenderer link failed: " + GLES20.glGetProgramInfoLog(p));
            GLES20.glDeleteProgram(p);
            return 0;
        }
        GLES20.glDeleteShader(v);
        GLES20.glDeleteShader(f);
        return p;
    }

    private static int compile(int type, String src) {
        int sh = GLES20.glCreateShader(type);
        GLES20.glShaderSource(sh, src);
        GLES20.glCompileShader(sh);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(sh, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) {
            Log.w(TAG, "SceneRenderer shader failed: " + GLES20.glGetShaderInfoLog(sh));
            GLES20.glDeleteShader(sh);
            return 0;
        }
        return sh;
    }
}
