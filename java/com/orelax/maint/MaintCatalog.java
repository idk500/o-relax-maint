package com.orelax.maint;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.util.Log;

import java.io.InputStream;
import java.lang.reflect.Method;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;

/**
 * Built-in catalog for offline first runs ("内置为底，联网时更新").
 *
 * The app requests the listen catalog only when the listen page's data source is first
 * observed (after the built-in decode), and never retries a failed request: a fresh
 * install started in airplane mode used to stay empty until the app was restarted online.
 * This class intercepts the remote data source (e4.s.a, patch 0012) and, for a fresh
 * install without network, serves the catalog shipped as an asset through the app's own
 * parse/merge path:
 *
 *   asset JSON --(a plain Gson, the same reflective parse the network layer uses)-->
 *   RemoteResponse<ListenFeature> --> e4.s.g() (the same function the network response
 *   goes through, so the Dolby gating and every check apply unchanged) --> e4.d -->
 *   w2.d SUCCESS --> e4.l.B() save(), which also writes listen_local_source_version.
 *
 * Serving is deliberately narrow:
 * - only for a fresh state: the repository passes NO request context (e4.c) when the
 *   stored version is 0 — a fresh install or a version key cleared for a re-sync
 *   (e4.m$e only builds e4.c when the version is non-zero). A non-null context always
 *   goes to the network;
 * - only when the device has NO network: online, the real request runs and the server
 *   decides whether its catalog is newer; a re-sync with network therefore keeps
 *   fetching real data, and rows the user deleted are never resurrected.
 * Everything is wrapped: any failure returns null and the original network path runs.
 */
public final class MaintCatalog {
    private static final String TAG = "OrelaxMaint";

    private MaintCatalog() {}

    /**
     * Called at the head of e4.s.a (patch 0012). Returns a w2.d that the repository
     * treats exactly like a network result, or {@code null} to run the original path.
     *
     * @param context      e4.s's context field
     * @param source       the e4.s instance (its private g() builds e4.d from a response)
     * @param request      the e4.c request context, or null when the stored version is 0
     *                     (fresh install / cleared keys) — exactly the case served here
     * @param continuation unused; the interception is synchronous
     */
    public static Object intercept(Context context, Object source, Object request, Object continuation) {
        try {
            if (context == null || source == null || request != null) return null;
            if (online(context)) return null;                                    // online: real request
            String language = language(context);
            Object parsed = parse(context, language);
            if (parsed == null) return null;
            Class<?> response = Class.forName("com.coloros.relax.bean.RemoteResponse");
            Method g = source.getClass().getDeclaredMethod("g", response, String.class);
            g.setAccessible(true);
            Object data = g.invoke(source, parsed, language);
            if (data == null) {
                Log.w(TAG, "builtin catalog: parse produced no usable data, falling back");
                return null;
            }
            Class<?> result = Class.forName("w2.d");
            Object companion = result.getDeclaredField("d").get(null);   // w2.d$a (R8 name)
            Object out = companion.getClass().getMethod("d", Object.class).invoke(companion, data);
            Log.i(TAG, "builtin catalog served for language " + language + " (offline fresh state)");
            return out;
        } catch (Throwable t) {
            Log.w(TAG, "builtin catalog failed, falling back to the network path", t);
            return null;
        }
    }

    /** The request language: the app's own fallback (b4.a.a is static, one Context arg). */
    private static String language(Context context) {
        try {
            Object l = Class.forName("b4.a").getMethod("a", Context.class).invoke(null, context);
            return l instanceof String ? (String) l : null;
        } catch (Throwable t) {
            return null;
        }
    }

    /** Reads and parses the shipped catalog asset for the language, or null. */
    private static Object parse(Context context, String language) {
        String asset = language != null && language.startsWith("zh")
                ? "orelax/catalog-zh.json" : "orelax/catalog-en.json";
        try (InputStream in = context.getAssets().open(asset)) {
            java.io.Reader reader = new java.io.InputStreamReader(in, java.nio.charset.StandardCharsets.UTF_8);
            final Type feature = Class.forName("com.coloros.relax.bean.ListenFeature");
            final Class<?> response = Class.forName("com.coloros.relax.bean.RemoteResponse");
            Type type = new ParameterizedType() {
                @Override public Type[] getActualTypeArguments() { return new Type[]{feature}; }
                @Override public Type getRawType() { return response; }
                @Override public Type getOwnerType() { return null; }
            };
            // The app's network layer parses with a plain `new Gson()` (ra.b), so the same
            // reflective parse sees the same field names; Gson is not on the compile
            // classpath, hence reflection here.
            Class<?> gson = Class.forName("com.google.gson.Gson");
            Object parser = gson.getDeclaredConstructor().newInstance();
            return gson.getMethod("fromJson", java.io.Reader.class, Type.class).invoke(parser, reader, type);
        } catch (Throwable t) {
            Log.w(TAG, "builtin catalog: cannot read/parse " + asset, t);
            return null;
        }
    }

    private static boolean online(Context context) {
        try {
            ConnectivityManager cm =
                    (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return false;
            Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Throwable t) {
            return false;   // cannot tell: assume offline so the asset can serve
        }
    }
}
