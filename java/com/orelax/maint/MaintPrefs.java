package com.orelax.maint;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.sqlite.SQLiteDatabase;
import android.util.Log;

import java.lang.reflect.Field;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Maintenance switches, stored in the app's existing "config" SharedPreferences so they
 * survive alongside the original settings. All accessors are cheap: cached booleans
 * refreshed by init() (called from BaseApplication.onCreate) and by the settings dialog.
 */
public final class MaintPrefs {
    private static final String TAG = "OrelaxMaint";
    private static volatile Context sApp;
    private static volatile boolean sDolby = true;   // maint_show_dolby_content
    private static volatile boolean sSpace = true;   // maint_force_space_scenes
    private static volatile boolean sLive = true;    // maint_live_updates
    private static volatile boolean sFps = true;     // maint_cap_fps
    private static volatile boolean sDuck = false;   // maint_duck_pause
    private static volatile boolean sDebug = false;  // maint_debug_log
    private static volatile boolean sScenes = false; // maint_inject_scenes (experimental)

    private MaintPrefs() {}

    public static void init(Context context) {
        if (context == null || sApp != null) return;
        Context app = context.getApplicationContext();
        SharedPreferences p = app.getSharedPreferences("config", 0);
        if (!p.getBoolean("maint_resync_catalog_done_v134", false)) {
            // One-shot (v134): drop the cached catalog version markers so the next
            // listen/explore page visit re-syncs with the same request as a fresh
            // install. The content gating filters ran before the rows ever reached
            // this install's database, so without this the Dolby/space rows never
            // come back (server answers no-update, save() early-exits). Rows are
            // merged by id, download state survives. Cleared keys + no network is
            // self-healing: the sync retries on the next launch. At init() time no
            // catalog singleton exists yet, so only the prefs need clearing here.
            clearCatalogVersionKeys(app);
            p.edit().putBoolean("maint_resync_catalog_done_v134", true).apply();
            Log.i(TAG, "catalog re-sync forced (listen/space/map)");
        }
        // Round 5 P3: import the slim content pack once (waits for the catalog itself).
        MaintPack.start(app);
        sDolby = p.getBoolean("maint_show_dolby_content", true);
        sSpace = p.getBoolean("maint_force_space_scenes", true);
        sLive = p.getBoolean("maint_live_updates", true);
        sFps = p.getBoolean("maint_cap_fps", true);
        sDuck = p.getBoolean("maint_duck_pause", false);
        sDebug = p.getBoolean("maint_debug_log", false);
        sScenes = p.getBoolean("maint_inject_scenes", false);
        sApp = app;
        log("init ok");
    }

    /** Cached app context; falls back to ActivityThread.currentApplication via reflection. */
    public static Context app() {
        if (sApp == null) {
            try {
                Class<?> at = Class.forName("android.app.ActivityThread");
                Object cur = at.getMethod("currentApplication").invoke(null);
                if (cur instanceof Context) init((Context) cur);
            } catch (Throwable t) {
                if (sDebug) Log.w(TAG, "app() fallback failed", t);
            }
        }
        return sApp;
    }

    public static boolean showDolby(Context ctx) {
        if (sApp == null && ctx != null) init(ctx);
        return sDolby;
    }

    public static boolean forceSpaceScenes() { app(); return sSpace; }
    public static boolean liveUpdates() { return sLive; }
    public static boolean capFps() { return sFps; }
    public static boolean duckPause() { return sDuck; }
    public static boolean debugLog() { return sDebug; }
    public static boolean scenesInject() { return sScenes; }

    public static final String KEY_DOLBY = "maint_show_dolby_content";
    public static final String KEY_SPACE = "maint_force_space_scenes";

    /** Drop the listen/space/map catalog version caches so the next page visit performs a
     *  full catalog re-sync (identical request to a fresh install), and reset the same
     *  caches inside the running process (see resetInMemoryCatalogCache). Uses commit()
     *  so that an immediate "restart now" cannot lose the write.
     *  @return the in-memory reset status (empty when there was no context). */
    public static String clearCatalogVersionKeys(Context app) {
        Context c = app == null ? app() : app;
        if (c == null) return "";
        try {
            SharedPreferences.Editor e1 = c.getSharedPreferences("listen", 0).edit()
                    .remove("listen_local_source_version")
                    .remove("listen_local_source_language")
                    .remove("listen_local_source_file_host");
            SharedPreferences.Editor e2 = c.getSharedPreferences("space", 0).edit()
                    .remove("space_local_source_version")
                    .remove("space_local_source_language")
                    .remove("space_local_source_file_host");
            SharedPreferences.Editor e3 = c.getSharedPreferences("map", 0).edit()
                    .remove("map_local_source_version")
                    .remove("map_local_source_language")
                    .remove("map_local_source_file_host");
            e1.commit();
            e2.commit();
            e3.commit();
            Log.i(TAG, "catalog version keys cleared (listen/space/map)");
        } catch (Throwable t) {
            Log.w(TAG, "clearCatalogVersionKeys failed", t);
        }
        return resetInMemoryCatalogCache();
    }

    /**
     * Round 3 (D7): the three catalog singletons keep the synced version / language /
     * file host in memory (AtomicLong + two AtomicReference fields) and only fall back to
     * the prefs when those are zero/null, so clearing the prefs did nothing until the
     * process restarted. Each singleton is a lazily-created instance held by a z2.o
     * (volatile value field "a"); if it already exists, every AtomicLong is set to 0 and
     * every AtomicReference to null, which is the "never synced" state. Not yet created
     * means nothing is cached, so nothing is done.
     */
    public static String resetInMemoryCatalogCache() {
        StringBuilder sb = new StringBuilder();
        resetOne(sb, "listen", "e4.m", "j");
        resetOne(sb, "space", "s4.m", "i");
        resetOne(sb, "map", "s3.t", "k");
        Log.i(TAG, "in-memory catalog cache reset " + sb);
        return sb.toString();
    }

    private static void resetOne(StringBuilder sb, String name, String cls, String holderField) {
        try {
            Class<?> c = Class.forName(cls);
            Field hf = c.getDeclaredField(holderField);
            hf.setAccessible(true);
            Object holder = hf.get(null);
            if (holder == null) {
                sb.append(name).append("=noholder ");
                return;
            }
            // z2.o.a() would CREATE the singleton when absent; read the value instead.
            Object inst;
            try {
                Field vf = holder.getClass().getDeclaredField("a");
                vf.setAccessible(true);
                inst = vf.get(holder);
            } catch (Throwable t) {
                inst = holder.getClass().getMethod("a").invoke(holder);
            }
            if (inst == null) {
                sb.append(name).append("=fresh ");
                return;
            }
            int n = 0;
            for (Field f : inst.getClass().getDeclaredFields()) {
                Class<?> t = f.getType();
                if (t == AtomicLong.class || t == AtomicReference.class) {
                    f.setAccessible(true);
                    Object v = f.get(inst);
                    if (v instanceof AtomicLong) ((AtomicLong) v).set(0);
                    else if (v instanceof AtomicReference) ((AtomicReference<?>) v).set(null);
                    else continue;
                    n++;
                }
            }
            sb.append(name).append("=reset:").append(n).append(' ');
        } catch (Throwable t) {
            sb.append(name).append("=fail:").append(t.getClass().getSimpleName()).append(' ');
        }
    }

    /** Cached catalog version (prefs), for diagnostics. The value is not always a String
     *  (listen stores a long), so read the raw map instead of getString(). */
    private static String pref(String file, String key) {
        Context c = app();
        if (c == null) return "?";
        try {
            return String.valueOf(c.getSharedPreferences(file, 0).getAll().get(key));
        } catch (Throwable t) {
            return "?" + t.getClass().getSimpleName();
        }
    }

    /** Text block for the maintenance dialog's "copy diagnostics" button. */
    public static String diagnostics() {
        StringBuilder sb = new StringBuilder();
        Context c = app();
        try {
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            sb.append("O Relax ").append(pi.versionName).append(" (").append(pi.versionCode).append(")\n");
        } catch (Throwable t) {
            sb.append("version unknown\n");
        }
        sb.append("SDK_INT=").append(android.os.Build.VERSION.SDK_INT);
        try {
            Class<?> sp = Class.forName("android.os.SystemProperties");
            sb.append(" minor=").append(sp.getMethod("get", String.class, String.class)
                    .invoke(null, "ro.build.version.sdk_minor", ""));
        } catch (Throwable t) {
            sb.append(" minor=unknown");
        }
        sb.append('\n');
        try {
            Object r = android.app.NotificationManager.class.getMethod("canPostPromotedNotifications")
                    .invoke(c.getSystemService(Context.NOTIFICATION_SERVICE));
            sb.append("canPostPromotedNotifications=").append(r).append('\n');
        } catch (Throwable t) {
            sb.append("canPostPromotedNotifications=unknown (")
                    .append(t.getClass().getSimpleName()).append(")\n");
        }
        try {
            Object r = c.getPackageManager().checkPermission("android.permission.POST_NOTIFICATIONS",
                    c.getPackageName());
            sb.append("POST_NOTIFICATIONS granted=").append(r).append('\n');
        } catch (Throwable t) {
            sb.append("POST_NOTIFICATIONS=?\n");
        }
        sb.append("catalog listen=").append(pref("listen", "listen_local_source_version"))
                .append(" space=").append(pref("space", "space_local_source_version"))
                .append(" map=").append(pref("map", "map_local_source_version")).append('\n');
        sb.append("listen_media rows=").append(mediaRowCount(c)).append('\n');
        sb.append("scene fps: ").append(com.orelax.maint.SceneRenderer.fpsDiag()).append('\n');
        sb.append("scene params: ").append(pref("config", "maint_scene_params")).append('\n');
        sb.append("Live Update:\n").append(MaintLiveUpdate.diag());
        return sb.toString();
    }

    private static String mediaRowCount(Context c) {
        SQLiteDatabase db = null;
        try {
            db = SQLiteDatabase.openDatabase(c.getDatabasePath("relax_database").getPath(),
                    null, SQLiteDatabase.OPEN_READONLY);
            return String.valueOf(android.database.DatabaseUtils.queryNumEntries(db, "listen_media"));
        } catch (Throwable t) {
            return "unknown (" + t.getClass().getSimpleName() + ")";
        } finally {
            if (db != null) try { db.close(); } catch (Throwable ignored) {}
        }
    }

    /** Raw string preference (the scene parameter lab's JSON). */
    public static void setRaw(String key, String value) {
        Context app = app();
        if (app != null) app.getSharedPreferences("config", 0).edit().putString(key, value).apply();
    }

    public static void set(String key, boolean value) {
        Context app = app();
        if (app != null) app.getSharedPreferences("config", 0).edit().putBoolean(key, value).apply();
        switch (key) {
            case "maint_show_dolby_content": sDolby = value; break;
            case "maint_force_space_scenes": sSpace = value; break;
            case "maint_live_updates": sLive = value; break;
            case "maint_cap_fps": sFps = value; break;
            case "maint_duck_pause": sDuck = value; break;
            case "maint_debug_log": sDebug = value; break;
            case "maint_inject_scenes": sScenes = value; break;
        }
        log(key + " = " + value);
        // Gating happens at catalog-sync time, so toggling these switches only takes
        // effect after a re-sync. Only the ON direction triggers it here (round 3, D1):
        // a re-sync while a switch is OFF makes the catalog merger treat the filtered
        // rows as deletions and remove their downloaded files and mix records.
        if (value && (KEY_DOLBY.equals(key) || KEY_SPACE.equals(key))) {
            clearCatalogVersionKeys(null);
        }
        if ("maint_live_updates".equals(key)) {
            if (value) MaintLiveUpdate.onPlaybackUpdate(MediaSessionBridge.lastPlaying());
            else MaintLiveUpdate.cancel();
        }
        if ("maint_debug_log".equals(key)) {
            // Exported + all API levels only while debugging; re-register on change.
            MaintLiveUpdate.restartReceiver();
        }
    }

    // ---- code-rendered scene parameters (round 5, the maintenance dialog's lab) ----

    /** The lab's stored JSON (raw, may be empty). */
    public static String sceneParamsJson() {
        try {
            return app().getSharedPreferences("config", 0).getString("maint_scene_params", "");
        } catch (Throwable t) {
            return "";
        }
    }

    /**
     * Parses the lab's JSON over the prototype defaults. Null when json is blank (the
     * defaults are used); a malformed or non-object JSON is reported and the defaults
     * win — the scene never loses its look because of a bad paste.
     */
    public static SceneRenderer.Params sceneParams(String json) {
        SceneRenderer.Params d = new SceneRenderer.Params();
        if (json == null || json.trim().isEmpty()) return d;
        try {
            org.json.JSONObject o = new org.json.JSONObject(json);
            d.ringInner = (float) o.optDouble("ringInner", d.ringInner);
            d.ringTravel = (float) o.optDouble("ringTravel", d.ringTravel);
            d.ringWidth = (float) o.optDouble("ringWidth", d.ringWidth);
            d.ringAlpha = (float) o.optDouble("ringAlpha", d.ringAlpha);
            d.stillRadius = (float) o.optDouble("stillRadius", d.stillRadius);
            d.stillWidth = (float) o.optDouble("stillWidth", d.stillWidth);
            d.stillAlpha = (float) o.optDouble("stillAlpha", d.stillAlpha);
            d.glowInner = (float) o.optDouble("glowInner", d.glowInner);
            d.glowOuter = (float) o.optDouble("glowOuter", d.glowOuter);
            d.glowBreathe = (float) o.optDouble("glowBreathe", d.glowBreathe);
            d.glowPad = (float) o.optDouble("glowPad", d.glowPad);
            d.glowAlpha = (float) o.optDouble("glowAlpha", d.glowAlpha);
            d.glowDepth = (float) o.optDouble("glowDepth", d.glowDepth);
            d.rate = (float) o.optDouble("rate", d.rate);
            d.scale = (float) o.optDouble("scale", d.scale);
            d.centreDx = (float) o.optDouble("centreDx", d.centreDx);
            d.centreDy = (float) o.optDouble("centreDy", d.centreDy);
            float[] bg = rgb(o, "bg");   if (bg != null) d.bg = bg;
            float[] ac = rgb(o, "accent"); if (ac != null) d.accent = ac;
            float[] st = rgb(o, "still");  if (st != null) d.still = st;
            Log.i(TAG, "scene params parsed: " + o);
            return d;
        } catch (Throwable t) {
            Log.w(TAG, "scene params malformed, using defaults: " + t);
            return new SceneRenderer.Params();
        }
    }

    /** [r, g, b] in 0..1 from a JSON array of 0..255 values, or null. */
    private static float[] rgb(org.json.JSONObject o, String key) {
        org.json.JSONArray a = o.optJSONArray(key);
        if (a == null || a.length() != 3) return null;
        return new float[]{
                Math.max(0f, Math.min(1f, (float) a.optDouble(0, 0) / 255f)),
                Math.max(0f, Math.min(1f, (float) a.optDouble(1, 0) / 255f)),
                Math.max(0f, Math.min(1f, (float) a.optDouble(2, 0) / 255f))};
    }

    public static void log(String msg) {
        if (sDebug) Log.d(TAG, msg);
    }

    /** n4.c AUDIO_BECOMING_NOISY hook log line (acceptance of D6). */
    public static void logNoisy() {
        Log.i(TAG, "noisy -> pause");
    }
}
