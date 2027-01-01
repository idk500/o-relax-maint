package com.orelax.maint;

import android.content.Context;
import android.util.Log;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.lang.reflect.Method;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * One-time import of the slim content pack shipped as APK assets (patch P3): thumbs,
 * covers and music for every catalog scene, written to the same files/listen/media tree
 * the app's downloader uses and marked through the app's own DAO, so the scenes show as
 * downloaded and play with no video file (cover + music).
 *
 * Flow (background thread, started from MaintPrefs.init at application create):
 *   1. read assets/orelax/slim-pack.json (mediaId, type code, md5, asset path);
 *   2. wait (up to 5 min; the built-in decode alone takes minutes) until the catalog is in the database — the DAO only has the
 *      rows after the catalog sync, which for a fresh offline start is the built-in
 *      catalog served by MaintCatalog;
 *   3. for every pack entry whose resource row exists and has no localPath: copy the
 *      asset to files/listen/media/<mediaId>/<type>.relax through a temp file, verify
 *      the md5 while writing, rename, then set the row's localPath (DAO o) and mark the
 *      media downloaded (DAO s) — the same calls the download-completion path makes;
 *   4. write the one-shot marker. A user who later deletes a download is never
 *      re-imported: the marker wins, whatever the rows look like afterwards.
 *
 * The DAO (c4.d) and the resource rows are reached reflectively (the fields and types
 * are this build's R8-renamed surface, the same path MaintPrefs uses for the cache
 * reset); the Type enum object for the DAO call is taken from the row itself, so no
 * constant name is referenced. Everything is wrapped: any failure is logged and skips
 * the entry, never the app.
 */
public final class MaintPack {
    private static final String TAG = "OrelaxMaint";
    private static final String DONE_KEY = "maint_pack_import_done_v138";
    /** Maps the row's Type enum name to the pack's type code (the Room int codes). */
    private static final Map<String, Integer> TYPE_BY_NAME = new HashMap<>();

    static {
        TYPE_BY_NAME.put("THUMB", 1);
        TYPE_BY_NAME.put("IMAGE", 2);
        TYPE_BY_NAME.put("MUSIC", 3);
    }

    private MaintPack() {}

    /** Entry point; returns immediately, the work happens on a daemon thread. */
    public static void start(Context context) {
        try {
            final Context app = context.getApplicationContext();
            Thread t = new Thread(new Runnable() {
                @Override public void run() { importPack(app); }
            }, "MaintPack");
            t.setDaemon(true);
            t.start();
        } catch (Throwable t) {
            Log.w(TAG, "MaintPack start failed", t);
        }
    }

    private static void importPack(Context context) {
        try {
            if (prefs(context).getBoolean(DONE_KEY, false)) {
                Log.i(TAG, "pack: import already done, skipping");
                return;
            }
            Map<String, Map<Integer, Entry>> pack = readPack(context);
            if (pack.isEmpty()) {
                // readPack already said why (no pack in this APK, or unreadable)
                return;
            }
            // The repository singleton (and its DAO) is created lazily when the listen
            // page first initializes — at application-create time it is still absent.
            Object dao = null;
            boolean catalogReady = false;
            for (int waited = 0; waited < 300_000; waited += 2000) {
                if (dao == null) dao = dao(context);
                if (dao != null && !catalogReady) catalogReady = waitForCatalog(dao, pack);
                if (dao != null && catalogReady) break;
                Thread.sleep(2000);
            }
            if (dao == null) {
                Log.w(TAG, "pack: catalog DAO not reachable in 300 s, skipping (not marked done)");
                return;
            }
            if (!catalogReady) {
                Log.w(TAG, "pack: catalog did not appear in 300 s, skipping (not marked done)");
                return;
            }
            int[] n = importAll(context, dao, pack);
            prefs(context).edit().putBoolean(DONE_KEY, true).commit();
            Log.i(TAG, "pack: import done, copied " + n[0] + ", already there " + n[1]
                    + ", skipped " + n[2] + ", media marked " + n[3]);
        } catch (Throwable t) {
            Log.w(TAG, "pack: import aborted (not marked done)", t);
        }
    }

    private static class Entry {
        final String asset;
        final String md5;
        final int bytes;
        final String title;

        Entry(String asset, String md5, int bytes, String title) {
            this.asset = asset;
            this.md5 = md5;
            this.bytes = bytes;
            this.title = title;
        }
    }

    private static android.content.SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("config", Context.MODE_PRIVATE);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Map<Integer, Entry>> readPack(Context context) {
        Map<String, Map<Integer, Entry>> pack = new HashMap<>();
        try (InputStream in = context.getAssets().open("orelax/slim-pack.json")) {
            java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[8192];
            int n;
            while ((n = in.read(b)) > 0) buf.write(b, 0, n);
            org.json.JSONObject manifest = new org.json.JSONObject(new String(buf.toByteArray()));
            org.json.JSONArray entries = manifest.getJSONArray("entries");
            for (int i = 0; i < entries.length(); i++) {
                org.json.JSONObject e = entries.getJSONObject(i);
                String mediaId = e.getString("mediaId");
                int type = e.getInt("type");
                Map<Integer, Entry> perMedia = pack.get(mediaId);
                if (perMedia == null) {
                    perMedia = new HashMap<>();
                    pack.put(mediaId, perMedia);
                }
                perMedia.put(type, new Entry(e.getString("asset"), e.getString("md5"),
                        e.getInt("bytes"), e.optString("title")));
            }
        } catch (java.io.FileNotFoundException absent) {
            // the "online" build variant (SLIM_PACK=0) ships no pack: expected, not a warning
            Log.i(TAG, "pack: not built into this APK");
        } catch (Throwable t) {
            Log.w(TAG, "pack: cannot read slim-pack.json", t);
        }
        return pack;
    }

    /** The app's listen catalog DAO (e4.m's c4.d), reached like the cache reset does. */
    private static Object dao(Context context) {
        try {
            Class<?> repo = Class.forName("e4.m");
            java.lang.reflect.Field holderField = repo.getDeclaredField("j");
            holderField.setAccessible(true);
            Object holder = holderField.get(null);
            if (holder == null) return null;
            Object instance;
            try {
                java.lang.reflect.Field value = holder.getClass().getDeclaredField("a");
                value.setAccessible(true);
                instance = value.get(holder);
            } catch (Throwable t) {
                instance = holder.getClass().getMethod("a").invoke(holder);
            }
            if (instance == null) return null;
            java.lang.reflect.Field daoField = instance.getClass().getDeclaredField("c");
            daoField.setAccessible(true);
            return daoField.get(instance);
        } catch (Throwable t) {
            Log.w(TAG, "pack: cannot reach the catalog DAO", t);
            return null;
        }
    }

    /** True once at least one of the pack's medias exists in the database. */
    private static boolean waitForCatalog(Object dao, Map<String, Map<Integer, Entry>> pack) throws Exception {
        Method k = dao.getClass().getDeclaredMethod("k");   // List<Media> all medias
        k.setAccessible(true);
        List<?> medias = (List<?>) k.invoke(dao);
        for (Object m : medias) {
            String id = (String) m.getClass().getMethod("getId").invoke(m);
            if (id != null && pack.containsKey(id)) return true;
        }
        return false;
    }

    /** {copied, alreadyThere, skipped, marked} */
    private static int[] importAll(Context context, Object dao, Map<String, Map<Integer, Entry>> pack) throws Exception {
        int copied = 0, already = 0, skipped = 0, marked = 0;
        Method g = dao.getClass().getDeclaredMethod("g", String.class);   // resources of a media
        Method o = dao.getClass().getDeclaredMethod("o", String.class,
                Class.forName("com.coloros.relax.bean.MediaResource$Type"), String.class);
        Method s = dao.getClass().getDeclaredMethod("s", String.class, boolean.class, boolean.class);
        o.setAccessible(true);
        s.setAccessible(true);
        File base = new File(context.getFilesDir(), "listen/media");
        for (Map.Entry<String, Map<Integer, Entry>> e : pack.entrySet()) {
            String mediaId = e.getKey();
            try {
                List<?> rows = (List<?>) g.invoke(dao, mediaId);
                if (rows == null || rows.isEmpty()) {
                    skipped += e.getValue().size();
                    continue;
                }
                int landed = 0;
                for (Object row : rows) {
                    String typeName = String.valueOf(row.getClass().getMethod("getType").invoke(row));
                    Integer code = TYPE_BY_NAME.get(typeName);
                    if (code == null) continue;                        // video/fold video: not in the pack
                    String localPath = (String) row.getClass().getMethod("getLocalPath").invoke(row);
                    Entry entry = e.getValue().get(code);
                    if (entry == null) continue;                       // row type not part of the pack
                    if (localPath != null && !localPath.isEmpty()) {
                        already++;
                        landed++;
                        continue;                                      // user's own download stays
                    }
                    File dst = new File(base, mediaId + "/" + code + ".relax");
                    String error = copyVerified(context, entry, dst);
                    if (error != null) {
                        Log.w(TAG, "pack: skip " + mediaId + "/" + code + ": " + error);
                        skipped++;
                        continue;
                    }
                    o.invoke(dao, mediaId, row.getClass().getMethod("getType").invoke(row),
                            dst.getAbsolutePath());
                    copied++;
                    landed++;
                }
                // Round 5 P3 fix: mark the media downloaded only when EVERY pack entry
                // for it landed (copied now or already there) — otherwise one corrupted
                // or missing file would leave a "downloaded" scene that cannot play.
                if (landed >= e.getValue().size() && !e.getValue().isEmpty()) {
                    s.invoke(dao, mediaId, true, false);
                    marked++;
                }
            } catch (Throwable t) {
                Log.w(TAG, "pack: media " + mediaId + " failed", t);
                skipped += e.getValue().size();
            }
        }
        return new int[]{copied, already, skipped, marked};
    }

    /** Copies the asset to dst via a temp file, verifying md5; returns null or the error. */
    private static String copyVerified(Context context, Entry entry, File dst) {
        File tmp = new File(dst.getParentFile(), dst.getName() + ".tmp");
        try {
            dst.getParentFile().mkdirs();
            MessageDigest md5 = MessageDigest.getInstance("MD5");
            try (InputStream in = context.getAssets().open(entry.asset);
                 FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] b = new byte[1 << 15];
                int n;
                while ((n = in.read(b)) > 0) {
                    md5.update(b, 0, n);
                    out.write(b, 0, n);
                }
            }
            String hex = toHex(md5.digest());
            if (!hex.equals(entry.md5)) {
                tmp.delete();
                return "md5 mismatch " + hex + " != " + entry.md5;
            }
            if (dst.exists()) dst.delete();
            if (!tmp.renameTo(dst)) return "rename failed";
            return null;
        } catch (Throwable t) {
            tmp.delete();
            return t.getClass().getSimpleName() + ": " + t.getMessage();
        }
    }

    private static String toHex(byte[] digest) {
        StringBuilder sb = new StringBuilder(32);
        for (byte b : digest) sb.append(Character.forDigit((b >> 4) & 15, 16))
                .append(Character.forDigit(b & 15, 16));
        return sb.toString();
    }
}
