package com.orelax.maint;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.ContextWrapper;
import android.view.View;
import android.widget.Toast;

/**
 * Maintenance settings dialog. Entry point: long-press inside the version information
 * dialog (Settings -> About O Relax). Uses only framework views; no new resources.
 */
public final class MaintSettings {
    private MaintSettings() {}

    /** Attached to the version text via a smali hook. */
    public static class LongClick implements View.OnLongClickListener, View.OnClickListener {
        @Override
        public void onClick(View v) {
            android.util.Log.i("OrelaxMaint", "click received on version text");
        }
        @Override
        public boolean onLongClick(View v) {
            android.util.Log.i("OrelaxMaint", "long-press received on version text");
            Activity a = unwrap(v.getContext());
            android.util.Log.i("OrelaxMaint", "activity=" + a);
            if (a != null && !a.isFinishing()) show(a);
            return true;
        }
    }

    private static Activity unwrap(Context c) {
        while (c instanceof ContextWrapper) {
            if (c instanceof Activity) return (Activity) c;
            c = ((ContextWrapper) c).getBaseContext();
        }
        return null;
    }

    public static void show(final Activity activity) {
        try {
            final boolean zh = activity.getResources().getConfiguration().locale.getLanguage().startsWith("zh");
            final String[] keys = {
                    MaintPrefs.KEY_DOLBY, MaintPrefs.KEY_SPACE,
                    "maint_live_updates", "maint_cap_fps", "maint_duck_pause", "maint_debug_log",
                    "maint_inject_scenes"};
            final int labIndex = 7;
            final boolean[] vals = {
                    MaintPrefs.showDolby(null), MaintPrefs.forceSpaceScenes(),
                    MaintPrefs.liveUpdates(), MaintPrefs.capFps(),
                    MaintPrefs.duckPause(), MaintPrefs.debugLog(),
                    MaintPrefs.scenesInject(), false};
            final String[] labels = zh
                    ? new String[]{
                    "显示杜比内容（绕过设备检测）",
                    "强制显示异世界 3D 场景",
                    "定时器流体云胶囊（Android 16）",
                    "限制界面帧率 60fps",
                    "音频焦点 CAN_DUCK 时暂停",
                    "调试日志",
                    "注入测试场景 + 代码渲染场景（实验）",
                    "场景调参实验室 ▸"}
                    : new String[]{
                    "Show Dolby content (bypass device check)",
                    "Force show 3D space scenes",
                    "Timer Live Update capsule (Android 16)",
                    "Cap UI frame rate at 60fps",
                    "Pause on audio focus CAN_DUCK",
                    "Debug logging",
                    "Inject test + code-rendered scenes (experimental)",
                    "Scene parameter lab ▸"};
            android.content.DialogInterface.OnMultiChoiceClickListener listener =
                    new android.content.DialogInterface.OnMultiChoiceClickListener() {
                        @Override
                        public void onClick(android.content.DialogInterface d, int which, boolean checked) {
                            if (which == labIndex) {
                                // not a switch: open the parameter lab, restore the box
                                ((android.app.AlertDialog) d).getListView().setItemChecked(which, false);
                                MaintSceneLab.show(activity);
                                return;
                            }
                            String key = keys[which];
                            MaintPrefs.set(key, checked);
                            // Round 3 (D1): the content filters run at catalog-sync time and
                            // the merger drops rows that are no longer in the catalog together
                            // with their downloaded files and mix records — so say so.
                            if (MaintPrefs.KEY_DOLBY.equals(key) || MaintPrefs.KEY_SPACE.equals(key)) {
                                Toast.makeText(activity, checked
                                        ? (zh ? "已开启，重新同步后生效" : "Enabled; takes effect after the next catalog sync")
                                        : (zh ? "已关闭。下次目录同步时生效，并会删除这些内容的已下载文件与混音记录"
                                              : "Disabled. Applies at the next catalog sync, which also deletes the downloaded files and mix records of this content"),
                                        Toast.LENGTH_LONG).show();
                            }
                        }
                    };
            android.app.AlertDialog.Builder builder = new AlertDialog.Builder(activity);
            builder
                    .setTitle(zh ? "O Relax 维护版设置" : "O Relax maintenance settings")
                    .setMultiChoiceItems(labels, vals, listener)
                    .setNeutralButton(zh ? "重新同步目录" : "Re-sync catalog",
                            new android.content.DialogInterface.OnClickListener() {
                                @Override
                                public void onClick(android.content.DialogInterface d, int w) {
                                    requestResync(activity, zh);
                                }
                            })
                    .setNegativeButton(zh ? "复制诊断信息" : "Copy diagnostics",
                            new android.content.DialogInterface.OnClickListener() {
                                @Override
                                public void onClick(android.content.DialogInterface d, int w) {
                                    copyDiagnostics(activity, zh);
                                }
                            })
                    .setPositiveButton(zh ? "好的" : "OK", null);
            show(builder);
        } catch (Throwable t) {
            MaintPrefs.log("settings dialog failed: " + t);
        }
    }

    /**
     * Shows an AlertDialog with visible buttons. On this app's theme the panel is light
     * while the button labels resolve to the (white) accent colour, so every button of the
     * maintenance dialogs was present but invisible (seen on the API 35 emulator, v135
     * smoke test). Button labels are repainted with the title's actual colour.
     */
    static void show(android.app.AlertDialog.Builder builder) {
        android.app.AlertDialog d = builder.create();
        d.show();
        try {
            // android.R.id.alertTitle is not in the public resources; resolve it by name.
            int titleId = d.getContext().getResources().getIdentifier("alertTitle", "id", "android");
            android.widget.TextView title = titleId == 0 ? null : (android.widget.TextView) d.findViewById(titleId);
            int color = title == null ? 0xFF000000 : title.getCurrentTextColor();
            int[] buttons = {android.content.DialogInterface.BUTTON_POSITIVE,
                    android.content.DialogInterface.BUTTON_NEGATIVE,
                    android.content.DialogInterface.BUTTON_NEUTRAL};
            for (int which : buttons) {
                android.widget.Button b = d.getButton(which);
                if (b != null) b.setTextColor(color);
            }
        } catch (Throwable t) {
            MaintPrefs.log("dialog button colour failed: " + t);
        }
    }

    /** "Re-sync catalog": with a content switch off, the re-sync deletes that content's
     *  downloads (D1), so ask first. With both switches on it only adds rows. */
    private static void requestResync(final Activity activity, final boolean zh) {
        boolean dolbyOff = !MaintPrefs.showDolby(null);
        boolean spaceOff = !MaintPrefs.forceSpaceScenes();
        if (dolbyOff || spaceOff) {
            StringBuilder which = new StringBuilder();
            if (dolbyOff) which.append(zh ? "“显示杜比内容”" : "\"Show Dolby content\"");
            if (dolbyOff && spaceOff) which.append(zh ? "和" : " and ");
            if (spaceOff) which.append(zh ? "“强制显示异世界 3D 场景”" : "\"Force show 3D space scenes\"");
            String msg = zh
                    ? which + "处于关闭状态。\n\n重新同步时，目录里不再出现的条目会被当作已删除：它们的已下载文件和混音记录将被清除（不可恢复）。\n\n想保留这些内容，请先打开对应开关再同步。"
                    : which + " is off.\n\nA re-sync treats entries missing from the catalog as deleted: their downloaded files and mix records will be removed (not recoverable).\n\nTo keep that content, turn the switch on before syncing.";
            android.app.AlertDialog.Builder builder = new AlertDialog.Builder(activity);
            builder
                    .setTitle(zh ? "重新同步目录？" : "Re-sync catalog?")
                    .setMessage(msg)
                    .setPositiveButton(zh ? "仍然同步" : "Sync anyway",
                            new android.content.DialogInterface.OnClickListener() {
                                @Override
                                public void onClick(android.content.DialogInterface d, int w) {
                                    doResync(activity, zh);
                                }
                            })
                    .setNegativeButton(zh ? "取消" : "Cancel", null);
            show(builder);
            android.util.Log.i("OrelaxMaint", "resync asked for confirmation (dolbyOff=" + dolbyOff + ", spaceOff=" + spaceOff + ")");
            return;
        }
        doResync(activity, zh);
    }

    private static void doResync(final Activity activity, final boolean zh) {
        String state = MaintPrefs.clearCatalogVersionKeys(null);
        android.util.Log.i("OrelaxMaint", "resync triggered from settings dialog: " + state);
        Toast.makeText(activity,
                zh ? "目录已重置" : "Catalog reset",
                Toast.LENGTH_SHORT).show();
        android.app.AlertDialog.Builder builder = new AlertDialog.Builder(activity);
        builder
                .setTitle(zh ? "目录已重置" : "Catalog reset")
                .setMessage(zh
                        ? "重新进入聆听页即可按全新安装的方式同步目录。如内容没有变化，请重启应用。"
                        : "Reopen the Listen page to sync the catalog like a fresh install. If nothing changes, restart the app.")
                .setPositiveButton(zh ? "立即重启" : "Restart now",
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface d, int w) {
                                android.os.Process.killProcess(android.os.Process.myPid());
                            }
                        })
                .setNegativeButton(zh ? "稍后" : "Later", null);
        show(builder);
    }

    private static void copyDiagnostics(Activity activity, boolean zh) {
        String text;
        try {
            text = MaintPrefs.diagnostics();
        } catch (Throwable t) {
            text = "diagnostics failed: " + t;
        }
        android.util.Log.i("OrelaxMaint", "diagnostics:\n" + text);
        try {
            ClipboardManager cm = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("O Relax diagnostics", text));
            Toast.makeText(activity, zh ? "诊断信息已复制" : "Diagnostics copied", Toast.LENGTH_SHORT).show();
        } catch (Throwable t) {
            Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
        }
    }
}
