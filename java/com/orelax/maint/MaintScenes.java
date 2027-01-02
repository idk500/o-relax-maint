package com.orelax.maint;

import android.content.Context;
import android.util.Log;

import com.coloros.relax.bean.Media;
import com.coloros.relax.bean.MediaCategory;
import com.coloros.relax.bean.MediaCategoryWithMediasAndResources;
import com.coloros.relax.bean.MediaResource;
import com.coloros.relax.bean.MediaWithResources;
import com.coloros.relax.bean.TrackPlayingInfo;

import java.util.ArrayList;
import java.util.List;

/**
 * Technical validation for hosting user-defined scenes (bpm-noise-lab) as first-class
 * media in the original listen framework. A scene maps to a {@code Media}
 * (title/cover/main audio), sound layers to existing {@code Track}s referenced through
 * {@code defaultTracks}; the user tunes them in the native mixing UI.
 *
 * Injection is presentation-level only — nothing is written to the catalog database:
 * - online path: e4.k.x() (sorted local DB list) passes through {@link #injectCategories};
 * - offline path: e4.b.&lt;init&gt; passes its freshly built category list through the same
 *   method BEFORE the field iput, so both the category list and the id->media map that is
 *   derived from it contain the scene.
 *
 * All bean references live in the nested {@link Beans} class so the shell links against
 * framework classes only; any failure — including a VerifyError while loading Beans — is
 * caught in {@link #injectCategories} and degrades to the original behaviour. Gated by
 * maint_inject_scenes (default OFF).
 */
public final class MaintScenes {
    public static final String SCENE_ID = "maint_test_scene";
    /** bpm-noise-lab "zen-sky" — first code-rendered scene (backdrop by SceneRenderer). */
    public static final String ZEN_ID = "maint_zen_sky";
    /**
     * 2027-01-02 (v140): the code-rendered scene 青松古刹 and its parameter lab were
     * withdrawn from the public face ("做得一般，暂时不上"). The code stays in the tree;
     * with this compile-time flag off the scene is never injected, so the plain
     * "Maint test scene" behind {@code maint_inject_scenes} is the only thing a developer
     * with adb can still bring up.
     */
    public static final boolean WITH_DRAWN_SCENE = false;
    /** VIDEO resource localPath of the zen scene; ScenePlayer recognises the scheme. */
    public static final String ZEN_VIDEO_URI = "scene://zen-sky/video";
    private static final String TAG = "OrelaxMaint";

    private MaintScenes() {}

    /** e4.k.x() (online) and e4.b.&lt;init&gt; (offline) hook. */
    public static List injectCategories(List categories) {
        try {
            if (!MaintPrefs.scenesInject()) return categories;
            if (categories == null || categories.isEmpty()) return categories;
            return new Beans().inject(MaintPrefs.app(), categories);
        } catch (Throwable t) {
            Log.w(TAG, "scene injection failed, returning original list", t);
            return categories;
        }
    }

    private static final class Beans {
        List inject(Context c, List categories) {
            if (c == null) return categories;
            List scenes = new ArrayList();
            MediaWithResources test = buildTestScene(c);
            if (test != null) scenes.add(test);
            MediaWithResources zen = WITH_DRAWN_SCENE ? buildZenScene(c) : null;
            if (zen != null) scenes.add(zen);
            if (scenes.isEmpty()) return categories;
            // Prefer the ambient row; fall back to the music row (server catalog order
            // is not guaranteed, so match by id in two passes).
            String target = pickCategory(categories, "environment");
            if (target == null) target = pickCategory(categories, "music");
            if (target == null) {
                Log.i(TAG, "no environment/music category found, scene not injected");
                return categories;
            }
            List out = new ArrayList(categories.size());
            boolean added = false;
            for (Object o : categories) {
                MediaCategoryWithMediasAndResources cat = (MediaCategoryWithMediasAndResources) o;
                MediaCategory mc = cat.getCategory();
                String id = mc == null ? null : mc.getId();
                if (!added && target.equals(id)) {
                    List medias = new ArrayList(cat.getMedias());
                    for (Object s : scenes) {
                        MediaWithResources scene = (MediaWithResources) s;
                        if (!containsId(medias, scene.getMedia().getId())) medias.add(scene);
                    }
                    out.add(cat.copy(mc, medias));
                    added = true;
                    continue;
                }
                out.add(o);
            }
            Log.i(TAG, scenes.size() + " scene(s) injected into category '" + target
                    + "' (" + categories.size() + " categories in)");
            return out;
        }

        private String pickCategory(List categories, String id) {
            for (Object o : categories) {
                MediaCategory mc = ((MediaCategoryWithMediasAndResources) o).getCategory();
                if (mc != null && id.equals(mc.getId())) return id;
            }
            return null;
        }

        private boolean containsId(List medias, String id) {
            for (Object o : medias) {
                Media m = ((MediaWithResources) o).getMedia();
                if (m != null && id.equals(m.getId())) return true;
            }
            return false;
        }

        /** Builds the test scene from existing built-in resources; resource ids are
         *  resolved at runtime because apktool reassigns them per build. */
        private MediaWithResources buildTestScene(Context c) {
            String title = resString(c, "maint_scene_test");
            if (title == null) {
                Log.w(TAG, "scene title resource missing, skipping injection");
                return null;
            }
            int music = resId(c, "summer_seashore_music", "raw");
            int thumb = resId(c, "summer_seashore_thumb", "drawable");
            int image = resId(c, "summer_seashore_image", "drawable");
            if (music == 0 || thumb == 0) {
                Log.w(TAG, "scene resources missing (music=" + music + " thumb=" + thumb + "), skipping");
                return null;
            }
            List defaultTracks = new ArrayList();
            defaultTracks.add(new TrackPlayingInfo("beach", 60));
            defaultTracks.add(new TrackPlayingInfo("walk_grove", 60));
            // order=0 (BUILT_IN_ORDER), isDownloaded=true, isNew=false, NOT built-in
            // (plain title), categoryId=environment so it lands in the ambient row.
            Media media = new Media(SCENE_ID, title, "environment",
                    true, false, 0, true, false, defaultTracks, null);
            List resources = new ArrayList();
            resources.add(new MediaResource(SCENE_ID, MediaResource.Type.MUSIC,
                    "built-in", "built-in", String.valueOf(music)));
            resources.add(new MediaResource(SCENE_ID, MediaResource.Type.THUMB,
                    "built-in", "built-in", String.valueOf(thumb)));
            if (image != 0) {
                resources.add(new MediaResource(SCENE_ID, MediaResource.Type.IMAGE,
                        "built-in", "built-in", String.valueOf(image)));
            }
            return new MediaWithResources(media, resources);
        }

        /** 青松古刹: code-rendered backdrop + a built-in music bed as a stand-in for
         *  the Web Audio synth (not ported yet). VIDEO uses newBuiltInLocalInstance shape
         *  (url "local", localPath = scene URI) so the page resolves it to that exact Uri
         *  and never treats it as a built-in video to skip. */
        private MediaWithResources buildZenScene(Context c) {
            String title = resString(c, "maint_scene_zen");
            int music = resId(c, "summer_seashore_music", "raw");
            int thumb = resId(c, "space_cruise_thumb", "drawable");
            int image = resId(c, "space_cruise_image", "drawable");
            if (title == null || music == 0 || thumb == 0) {
                Log.w(TAG, "zen scene resources missing (title=" + (title != null) + " music=" + music
                        + " thumb=" + thumb + "), skipping");
                return null;
            }
            List defaultTracks = new ArrayList();
            defaultTracks.add(new TrackPlayingInfo("walk_grove", 55));
            Media media = new Media(ZEN_ID, title, "environment",
                    true, false, 0, true, false, defaultTracks, null);
            List resources = new ArrayList();
            resources.add(new MediaResource(ZEN_ID, MediaResource.Type.MUSIC,
                    "built-in", "built-in", String.valueOf(music)));
            resources.add(new MediaResource(ZEN_ID, MediaResource.Type.THUMB,
                    "built-in", "built-in", String.valueOf(thumb)));
            if (image != 0) {
                resources.add(new MediaResource(ZEN_ID, MediaResource.Type.IMAGE,
                        "built-in", "built-in", String.valueOf(image)));
            }
            resources.add(new MediaResource(ZEN_ID, MediaResource.Type.VIDEO,
                    "local", "local", ZEN_VIDEO_URI));
            return new MediaWithResources(media, resources);
        }

        private int resId(Context c, String name, String type) {
            return c.getResources().getIdentifier(name, type, c.getPackageName());
        }

        private String resString(Context c, String name) {
            int id = resId(c, name, "string");
            return id == 0 ? null : c.getString(id);
        }
    }
}
