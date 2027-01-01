package com.orelax.maint;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;
import android.widget.Toast;

import java.lang.reflect.Constructor;
import java.util.List;
import java.util.Locale;

/**
 * Round 6: the visible link from the app to its own project (patch 0013).
 *
 * The About page (fragment g4/c0) lists User Agreement / Privacy Notice / Open source
 * licenses; this class appends a fourth row "项目主页与问题反馈 / Project page & feedback"
 * that opens the project's landing page in the browser, and tags the version line as a
 * community build. Nothing of it is behind a long-press or a hidden switch.
 *
 * The landing page is the account-level user site (https://idk500.github.io/) so the
 * page's content — the repository name, the feedback channels, the download link — can
 * change without rebuilding the APK. Every app class is reached reflectively (the R8
 * names are this build's surface); any failure leaves the About page exactly as it was.
 */
public final class MaintProject {
    private static final String TAG = "OrelaxMaint";
    public static final String URL_HOME = "https://idk500.github.io/";
    public static final String URL_ISSUES = "https://github.com/idk500/o-relax-maint/issues";
    public static final String URL_BILIBILI = "https://search.bilibili.com/all?keyword=idk500";

    private static final String ITEM = "com.coloros.relax.ui.widget.c1$e";
    private static final String ARROW = "com.coloros.relax.ui.widget.c1$h";
    /** Row index of our entry inside the About list, recorded when the list is built. */
    private static volatile int sPosition = -1;

    private MaintProject() {}

    private static boolean zh(Context c) {
        try {
            return c.getResources().getConfiguration().locale.getLanguage().startsWith("zh");
        } catch (Throwable t) {
            return Locale.getDefault().getLanguage().startsWith("zh");
        }
    }

    static String rowTitle(Context c) {
        return zh(c) ? "项目主页与问题反馈" : "Project page & feedback";
    }

    /** "Version: 2.2.36-maint" -> "Version: 2.2.36-maint · 社区维护版". */
    public static CharSequence versionLabel(CharSequence text) {
        try {
            String suffix = zh(MaintPrefs.app()) ? " · 社区维护版" : " · community build";
            return text == null ? null : text + suffix;
        } catch (Throwable t) {
            return text;
        }
    }

    /**
     * Called at the end of g4.c0.R1() with the freshly built row list and the fragment.
     * Appends our row in the same shape the stock rows use: c1$e(title, null, null, 7, null).
     */
    public static void append(List<Object> list, Object fragment) {
        try {
            if (list == null) return;
            Context c = contextOf(fragment);
            if (c == null) return;
            Class<?> arrow = Class.forName(ARROW);
            Constructor<?> ctor = Class.forName(ITEM).getConstructor(
                    String.class, String.class, Boolean.class, int.class, arrow);
            Object row = ctor.newInstance(rowTitle(c), null, null, 7, null);
            sPosition = list.size();
            list.add(row);
            Log.i(TAG, "project row appended to the About page at position " + sPosition);
        } catch (Throwable t) {
            sPosition = -1;
            Log.w(TAG, "project row not added, About page unchanged", t);
        }
    }

    /**
     * Called at the head of g4.c0$a.a(View, int). Returns true when the click was ours
     * (then the caller must return), false for every stock row. The parameter types must
     * match the patched smali call exactly: (Ljava/lang/Object;Landroid/view/View;I)Z.
     */
    public static boolean onAboutClick(Object fragment, android.view.View view, int position) {
        try {
            if (position != sPosition || sPosition < 0) return false;
            Context c = contextOf(fragment);
            if (c == null) return false;
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(URL_HOME));
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            // No resolveActivity() gate: the stock manifest's <queries> names no browser, so with
            // targetSdk 34 package visibility makes resolveActivity() null even on devices that
            // have a browser. The system still resolves the implicit intent itself when the
            // activity is started; only a device without any handler throws.
            try {
                c.startActivity(intent);
                Log.i(TAG, "project link opened in the browser: " + URL_HOME);
            } catch (android.content.ActivityNotFoundException e) {
                // no handler on this device: at least show where the page lives
                Toast.makeText(c, URL_HOME, Toast.LENGTH_LONG).show();
                Log.i(TAG, "project link: no browser on this device, address shown: " + URL_HOME);
            }
            return true;
        } catch (Throwable t) {
            Log.w(TAG, "project link failed", t);
            return false;
        }
    }

    /** androidx Fragment.getContext(), R8-renamed to o() in this build; falls back to the app. */
    private static Context contextOf(Object fragment) {
        if (fragment != null) {
            try {
                Object c = fragment.getClass().getMethod("o").invoke(fragment);
                if (c instanceof Context) return (Context) c;
            } catch (Throwable ignored) {
                // fall through to the application context
            }
        }
        return MaintPrefs.app();
    }
}
