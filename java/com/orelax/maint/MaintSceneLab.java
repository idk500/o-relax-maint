package com.orelax.maint;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.view.Gravity;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;

/**
 * Round 5: the scene parameter lab, opened from the maintenance dialog ("场景调参实验室").
 *
 * Three fixed presets (prototype / stronger / bigger & slower — formulas fixed in the
 * brief, defaults are bpm-noise-lab's theme-zen-sky values), a paste box for a JSON the
 * user tuned elsewhere, and "copy current". Applying writes the raw JSON into the
 * config prefs (maint_scene_params) and pushes it to the active SceneRenderer, whose
 * next frame (≤33 ms) uses the new values without restarting playback.
 */
final class MaintSceneLab {
    private MaintSceneLab() {}

    private static final String PRESET_STRONGER =
            "{\"ringWidth\":4.4,\"stillWidth\":4.0,\"ringAlpha\":0.60,\"stillAlpha\":0.50,"
          + "\"glowAlpha\":0.22,\"glowDepth\":0.26}";
    private static final String PRESET_SLOWER =
            "{\"scale\":1.5,\"rate\":0.15,\"ringTravel\":170}";

    public static void show(final Activity activity) {
        try {
            final boolean zh = activity.getResources().getConfiguration().locale.getLanguage().startsWith("zh");
            LinearLayout box = new LinearLayout(activity);
            box.setOrientation(LinearLayout.VERTICAL);
            final int pad = (int) (16 * activity.getResources().getDisplayMetrics().density);
            box.setPadding(pad, pad, pad, pad);

            android.widget.TextView title = new android.widget.TextView(activity);
            title.setText(zh
                    ? "选预设，或粘贴 JSON 后应用。参数即刻生效，无需重启播放。"
                    : "Pick a preset or paste JSON and apply. Values take effect at once, playback keeps running.");
            title.setPadding(0, 0, 0, pad / 2);
            box.addView(title);

            final EditText input = new EditText(activity);
            input.setMinLines(4);
            input.setGravity(Gravity.TOP);
            input.setHint(zh ? "当前参数 / 粘贴 JSON" : "Current params / paste JSON");
            input.setText(MaintPrefs.sceneParamsJson());

            LinearLayout presets = new LinearLayout(activity);
            presets.setOrientation(LinearLayout.HORIZONTAL);
            String[][] defs = {
                    {zh ? "原型" : "Prototype", "{}"},
                    {zh ? "加强" : "Stronger", PRESET_STRONGER},
                    {zh ? "更大更慢" : "Bigger & slower", PRESET_SLOWER},
            };
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            lp.setMargins(0, 0, pad / 2, 0);
            for (final String[] def : defs) {
                android.widget.Button b = new android.widget.Button(activity);
                b.setText(def[0]);
                b.setOnClickListener(new android.view.View.OnClickListener() {
                    @Override public void onClick(android.view.View v) {
                        input.setText(def[1]);
                        apply(activity, zh, def[1], def[0]);
                    }
                });
                presets.addView(b, lp);
            }
            box.addView(presets);
            box.addView(input);

            LinearLayout actions = new LinearLayout(activity);
            actions.setOrientation(LinearLayout.HORIZONTAL);
            android.widget.Button applyBtn = new android.widget.Button(activity);
            applyBtn.setText(zh ? "应用" : "Apply");
            applyBtn.setOnClickListener(new android.view.View.OnClickListener() {
                @Override public void onClick(android.view.View v) {
                    apply(activity, zh, input.getText().toString(), null);
                }
            });
            actions.addView(applyBtn, new LinearLayout.LayoutParams(0,
                    LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
            android.widget.Button copyBtn = new android.widget.Button(activity);
            copyBtn.setText(zh ? "复制当前参数" : "Copy current");
            copyBtn.setOnClickListener(new android.view.View.OnClickListener() {
                @Override public void onClick(android.view.View v) {
                    copy(activity, MaintPrefs.sceneParamsJson());
                    Toast.makeText(activity, zh ? "已复制当前参数" : "Current params copied",
                            Toast.LENGTH_SHORT).show();
                }
            });
            LinearLayout.LayoutParams lp2 = new LinearLayout.LayoutParams(0,
                    LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            lp2.setMargins(pad / 2, 0, 0, 0);
            actions.addView(copyBtn, lp2);
            box.addView(actions);

            // same helper as the maintenance dialog: on this theme the button labels
            // resolve to white-on-white, so they are repainted with the title colour
            // (the lab's Close button was invisible in 138)
            MaintSettings.show(new AlertDialog.Builder(activity)
                    .setTitle(zh ? "场景调参实验室" : "Scene parameter lab")
                    .setView(box)
                    .setPositiveButton(zh ? "关闭" : "Close", null));
        } catch (Throwable t) {
            MaintPrefs.log("scene lab failed: " + t);
        }
    }

    /** Validates (a blank string resets to the defaults), stores and pushes the JSON. */
    private static void apply(Activity activity, boolean zh, String json, String presetName) {
        try {
            String trimmed = json == null ? "" : json.trim();
            if (!trimmed.isEmpty()) new org.json.JSONObject(trimmed);   // parse check
            MaintPrefs.setRaw("maint_scene_params", trimmed);
            SceneRenderer.applyParams(trimmed);
            String what = presetName != null ? presetName
                    : (trimmed.isEmpty() ? (zh ? "默认参数" : "defaults") : "JSON");
            Toast.makeText(activity, zh ? "已应用：" + what : "Applied: " + what,
                    Toast.LENGTH_SHORT).show();
        } catch (Throwable t) {
            Toast.makeText(activity,
                    zh ? "JSON 无效，未应用" : "Invalid JSON, not applied",
                    Toast.LENGTH_LONG).show();
        }
    }

    private static void copy(Activity activity, String text) {
        try {
            android.content.ClipboardManager cm = (android.content.ClipboardManager)
                    activity.getSystemService(Activity.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(android.content.ClipData.newPlainText("orelax_scene_params", text));
        } catch (Throwable t) {
            MaintPrefs.log("scene lab copy failed: " + t);
        }
    }
}
