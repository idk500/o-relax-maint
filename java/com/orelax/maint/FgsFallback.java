package com.orelax.maint;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.pm.ServiceInfo;
import android.os.Build;

/**
 * Fallback foreground notification so RelaxMediaPlayerService always calls
 * startForeground() within the Android 12+ five-second window even when the
 * supplied notification parcel is missing/corrupt (a real crash risk on 14+).
 */
public final class FgsFallback {
    private static final String CHANNEL = "com.coloros.relax.maint_media_channel";
    private static final int ID = 46;

    private FgsFallback() {}

    public static void startForeground(Service service) {
        try {
            NotificationManager nm =
                    (NotificationManager) service.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "Media playback",
                        NotificationManager.IMPORTANCE_LOW);
                nm.createNotificationChannel(ch);
            }
            int icon = service.getResources().getIdentifier(
                    "appicon_relax", "mipmap", service.getPackageName());
            if (icon == 0) icon = android.R.drawable.ic_media_play;
            Notification n = new Notification.Builder(service, CHANNEL)
                    .setSmallIcon(icon)
                    .setContentTitle("O Relax")
                    .setOngoing(true)
                    .build();
            if (Build.VERSION.SDK_INT >= 29) {
                service.startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                service.startForeground(ID, n);
            }
            android.util.Log.w("OrelaxMaint", "fallback startForeground used");
        } catch (Throwable t) {
            android.util.Log.e("OrelaxMaint", "fallback startForeground failed: " + t);
        }
    }
}
