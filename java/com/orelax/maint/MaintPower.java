package com.orelax.maint;

import android.app.Activity;
import android.view.Display;
import android.view.Window;
import android.view.WindowManager;

/**
 * Power adaptations. Cap the UI frame rate at 60 Hz via preferredRefreshRate plus a
 * matching preferredDisplayModeId (both API 23+; minSdk is 26). On devices whose panel
 * only runs at 60 Hz this is a no-op. Controlled by maint_cap_fps (default ON).
 */
public final class MaintPower {
    private MaintPower() {}

    public static void applyFpsCap(Activity activity) {
        if (!MaintPrefs.capFps()) return;
        try {
            Window w = activity.getWindow();
            if (w == null) return;
            WindowManager.LayoutParams lp = w.getAttributes();
            Display d = activity.getWindowManager() != null
                    ? activity.getWindowManager().getDefaultDisplay() : null;
            if (d == null) return;
            Display.Mode cur = d.getMode();
            Display.Mode best = null;
            Display.Mode[] modes = d.getSupportedModes();
            if (modes != null && cur != null) {
                for (Display.Mode m : modes) {
                    if (m.getPhysicalWidth() == cur.getPhysicalWidth()
                            && m.getPhysicalHeight() == cur.getPhysicalHeight()
                            && m.getRefreshRate() <= 60.5f
                            && (best == null || m.getRefreshRate() > best.getRefreshRate())) {
                        best = m;
                    }
                }
            }
            lp.preferredRefreshRate = 60f;
            if (best != null) lp.preferredDisplayModeId = best.getModeId();
            w.setAttributes(lp);
            MaintPrefs.log("fps cap applied (mode="
                    + (best == null ? "n/a" : best.getModeId() + "@" + best.getRefreshRate()) + ")");
        } catch (Throwable t) {
            MaintPrefs.log("fps cap failed: " + t);
        }
    }
}
