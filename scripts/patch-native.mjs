import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2] || 'all';

const WIDGET_JAVA = `package com.mulpt.wraeclastterminal;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

public class WctWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.wct_widget);
        String header = "WCT · Open app to sync";
        StringBuilder lines = new StringBuilder();
        try {
            SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = prefs.getString("wct_widget_snapshot", null);
            if (raw != null && !raw.isEmpty()) {
                JSONObject obj = new JSONObject(raw);
                String updatedAt = obj.optString("updatedAt", "");
                header = "WCT Live" + (updatedAt.isEmpty() ? "" : " · " + updatedAt);
                JSONArray rows = obj.optJSONArray("rows");
                if (rows != null) {
                    for (int i = 0; i < Math.min(4, rows.length()); i++) {
                        JSONObject r = rows.getJSONObject(i);
                        if (i > 0) lines.append("\\n");
                        lines.append(r.optString("pair", ""))
                             .append("  ")
                             .append(r.optString("price", ""))
                             .append("  (")
                             .append(r.optString("d7", "0%"))
                             .append(")");
                    }
                }
            }
        } catch (Exception ignored) {}
        if (lines.length() == 0) {
            lines.append("Tap to open Wraeclast Terminal\\nand sync PoE 2 exchange rates.");
        }
        views.setTextViewText(R.id.wct_widget_title, header);
        views.setTextViewText(R.id.wct_widget_body, lines.toString());

        Intent launchIntent = new Intent(context, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, launchIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.wct_widget_root, pendingIntent);
        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/wct_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="12dp"
    android:background="#E60F172A">
    <TextView
        android:id="@+id/wct_widget_title"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="WCT Live"
        android:textColor="#22D3EE"
        android:textSize="12sp"
        android:textStyle="bold" />
    <TextView
        android:id="@+id/wct_widget_body"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:text="Tap to sync rates"
        android:textColor="#F1F5F9"
        android:textSize="11sp"
        android:fontFamily="monospace" />
</LinearLayout>
`;

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="180dp"
    android:minHeight="110dp"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/wct_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

function patchAndroid() {
  const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    let xml = fs.readFileSync(manifestPath, 'utf8');
    if (!xml.includes('android.permission.INTERNET')) {
      xml = xml.replace('<application', '<uses-permission android:name="android.permission.INTERNET" />\n    <application');
    }
    if (!xml.includes('android.permission.POST_NOTIFICATIONS')) {
      xml = xml.replace('<application', '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application');
    }
    if (!xml.includes('android:resizeableActivity')) {
      xml = xml.replace('<application', '<application android:resizeableActivity="true"');
    }
    if (!xml.includes('WctWidgetProvider')) {
      const receiver = `
        <receiver android:name=".WctWidgetProvider" android:exported="true">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/wct_widget_info" />
        </receiver>
    </application>`;
      xml = xml.replace('</application>', receiver);
    }
    fs.writeFileSync(manifestPath, xml, 'utf8');
    console.log('[patch-native] Patched AndroidManifest.xml (Notifications + Widget)');
  }

  // Write native Android Home-Screen Widget files
  const javaDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'mulpt', 'wraeclastterminal');
  const layoutDir = path.join('android', 'app', 'src', 'main', 'res', 'layout');
  const xmlDir = path.join('android', 'app', 'src', 'main', 'res', 'xml');
  fs.mkdirSync(javaDir, { recursive: true });
  fs.mkdirSync(layoutDir, { recursive: true });
  fs.mkdirSync(xmlDir, { recursive: true });
  fs.writeFileSync(path.join(javaDir, 'WctWidgetProvider.java'), WIDGET_JAVA, 'utf8');
  fs.writeFileSync(path.join(layoutDir, 'wct_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(xmlDir, 'wct_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  console.log('[patch-native] Generated Android WctWidgetProvider + layouts');

  const gradlePath = path.join('android', 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let g = fs.readFileSync(gradlePath, 'utf8');
    g = g.replace(/versionName\s+"[^"]+"/, 'versionName "7.10.0"');
    g = g.replace(/versionCode\s+\d+/, 'versionCode 7100');
    fs.writeFileSync(gradlePath, g, 'utf8');
    console.log('[patch-native] Updated android/app/build.gradle version 7.10.0 (7100)');
  }
}

function patchIos() {
  const plistPath = path.join('ios', 'App', 'App', 'Info.plist');
  if (fs.existsSync(plistPath)) {
    let plist = fs.readFileSync(plistPath, 'utf8');
    if (!plist.includes('UIStatusBarStyle')) {
      plist = plist.replace(
        '</dict>\n</plist>',
        '\t<key>UIStatusBarStyle</key>\n\t<string>UIStatusBarStyleLightContent</string>\n\t<key>UIViewControllerBasedStatusBarAppearance</key>\n\t<false/>\n</dict>\n</plist>'
      );
    }
    plist = plist.replace(
      /(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/,
      '$17.10.0$2'
    );
    plist = plist.replace(
      /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
      '$17100$2'
    );
    fs.writeFileSync(plistPath, plist, 'utf8');
    console.log('[patch-native] Patched ios/App/App/Info.plist (v7.10.0)');
  }
}

if (target === 'android' || target === 'all') patchAndroid();
if (target === 'ios' || target === 'all') patchIos();
