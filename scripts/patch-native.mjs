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
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;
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

    private static Bitmap renderChartBitmap(JSONArray pts, boolean isUp) {
        int w = 520, h = 160, pad = 12;
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        canvas.drawColor(Color.TRANSPARENT);
        if (pts == null || pts.length() < 2) return bmp;

        double min = Double.MAX_VALUE, max = -Double.MAX_VALUE;
        double[] vals = new double[pts.length()];
        for (int i = 0; i < pts.length(); i++) {
            vals[i] = pts.optDouble(i, 0);
            if (vals[i] < min) min = vals[i];
            if (vals[i] > max) max = vals[i];
        }
        double span = Math.max(1e-6, max - min);

        Paint gridPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        gridPaint.setColor(Color.argb(40, 148, 163, 184));
        gridPaint.setStrokeWidth(1.5f);
        canvas.drawLine(pad, h / 2f, w - pad, h / 2f, gridPaint);

        int strokeCol = isUp ? Color.rgb(16, 185, 129) : Color.rgb(244, 63, 94);
        Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        linePaint.setColor(strokeCol);
        linePaint.setStrokeWidth(4.5f);
        linePaint.setStyle(Paint.Style.STROKE);
        linePaint.setStrokeJoin(Paint.Join.ROUND);
        linePaint.setStrokeCap(Paint.Cap.ROUND);

        Path path = new Path();
        for (int i = 0; i < vals.length; i++) {
            float x = pad + (float) i / (vals.length - 1) * (w - pad * 2);
            float y = pad + (float) ((max - vals[i]) / span) * (h - pad * 2);
            if (i == 0) path.moveTo(x, y);
            else path.lineTo(x, y);
        }
        canvas.drawPath(path, linePaint);
        return bmp;
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.wct_widget);
        String header = "WCT · Open app to sync";
        String sub = "";
        StringBuilder body = new StringBuilder();
        boolean showChart = false;

        try {
            SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = prefs.getString("wct_widget_snapshot", null);
            if (raw != null && !raw.isEmpty()) {
                JSONObject obj = new JSONObject(raw);
                String mode = obj.optString("mode", "chart");
                String updatedAt = obj.optString("updatedAt", "");

                if ("chart".equals(mode)) {
                    JSONObject ch = obj.optJSONObject("chart");
                    if (ch != null) {
                        header = ch.optString("pair", "DIV/EX") + "  " + ch.optString("price", "");
                        sub = ch.optString("d7", "0%") + (updatedAt.isEmpty() ? "" : " · " + updatedAt);
                        JSONArray pts = ch.optJSONArray("points");
                        if (pts != null && pts.length() >= 2) {
                            Bitmap bmp = renderChartBitmap(pts, ch.optBoolean("isUp", true));
                            views.setImageViewBitmap(R.id.wct_widget_chart, bmp);
                            showChart = true;
                        }
                    }
                } else if ("item".equals(mode)) {
                    JSONObject it = obj.optJSONObject("item");
                    if (it != null) {
                        header = it.optString("name", "Pinned Item");
                        sub = it.optString("price", "") + (updatedAt.isEmpty() ? "" : " · " + updatedAt);
                        JSONArray mods = it.optJSONArray("mods");
                        if (mods != null) {
                            for (int i = 0; i < Math.min(4, mods.length()); i++) {
                                if (i > 0) body.append("\\n");
                                body.append("• ").append(mods.optString(i, ""));
                            }
                        }
                    }
                } else {
                    header = "WCT Rates" + (updatedAt.isEmpty() ? "" : " · " + updatedAt);
                    JSONArray rows = obj.optJSONArray("rows");
                    if (rows != null) {
                        for (int i = 0; i < Math.min(5, rows.length()); i++) {
                            JSONObject r = rows.getJSONObject(i);
                            if (i > 0) body.append("\\n");
                            body.append(r.optString("pair", ""))
                                .append("  ")
                                .append(r.optString("price", ""))
                                .append("  (")
                                .append(r.optString("d7", "0%"))
                                .append(")");
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        views.setTextViewText(R.id.wct_widget_title, header);
        views.setTextViewText(R.id.wct_widget_sub, sub);
        views.setViewVisibility(R.id.wct_widget_sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
        views.setViewVisibility(R.id.wct_widget_chart, showChart ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.wct_widget_body, showChart ? View.GONE : View.VISIBLE);
        if (!showChart) {
            if (body.length() == 0) body.append("Tap to open Wraeclast Terminal\\nand configure widget in Gear (⚙).");
            views.setTextViewText(R.id.wct_widget_body, body.toString());
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            context, 0, launchIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.wct_widget_root, pendingIntent);
        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
`;

const NOTIF_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFFFF"
        android:strokeWidth="2"
        android:strokeLineJoin="round"
        android:pathData="M12,2L4,7v10l8,5 8,-5V7l-8,-5z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#FFFFFFFF"
        android:strokeWidth="2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M7,14L10,11L13,13L17,8" />
</vector>
`;

const WIDGET_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#EB0F172A" />
    <corners android:radius="18dp" />
    <stroke android:width="1dp" android:color="#4D94A3B8" />
</shape>
`;

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/wct_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="12dp"
    android:background="@drawable/wct_widget_bg">
    <TextView
        android:id="@+id/wct_widget_title"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text="WCT Live"
        android:textColor="#22D3EE"
        android:textSize="13sp"
        android:textStyle="bold"
        android:maxLines="1"
        android:ellipsize="end" />
    <TextView
        android:id="@+id/wct_widget_sub"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:text=""
        android:textColor="#94A3B8"
        android:textSize="10sp"
        android:fontFamily="monospace" />
    <ImageView
        android:id="@+id/wct_widget_chart"
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:layout_marginTop="4dp"
        android:scaleType="fitXY"
        android:visibility="gone" />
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
    console.log('[patch-native] Patched AndroidManifest.xml');
  }

  const javaDir = path.join('android', 'app', 'src', 'main', 'java', 'com', 'mulpt', 'wraeclastterminal');
  const layoutDir = path.join('android', 'app', 'src', 'main', 'res', 'layout');
  const drawableDir = path.join('android', 'app', 'src', 'main', 'res', 'drawable');
  const xmlDir = path.join('android', 'app', 'src', 'main', 'res', 'xml');
  fs.mkdirSync(javaDir, { recursive: true });
  fs.mkdirSync(layoutDir, { recursive: true });
  fs.mkdirSync(drawableDir, { recursive: true });
  fs.mkdirSync(xmlDir, { recursive: true });
  fs.writeFileSync(path.join(javaDir, 'WctWidgetProvider.java'), WIDGET_JAVA, 'utf8');
  fs.writeFileSync(path.join(drawableDir, 'wct_widget_bg.xml'), WIDGET_BG_XML, 'utf8');
  fs.writeFileSync(path.join(drawableDir, 'ic_stat_wct.xml'), NOTIF_ICON_XML, 'utf8');
  fs.writeFileSync(path.join(layoutDir, 'wct_widget.xml'), WIDGET_LAYOUT_XML, 'utf8');
  fs.writeFileSync(path.join(xmlDir, 'wct_widget_info.xml'), WIDGET_INFO_XML, 'utf8');
  console.log('[patch-native] Generated 3-mode Android WctWidgetProvider (Chart / List / Item)');

  const gradlePath = path.join('android', 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let g = fs.readFileSync(gradlePath, 'utf8');
    g = g.replace(/versionName\s+"[^"]+"/, 'versionName "7.10.2"');
    g = g.replace(/versionCode\s+\d+/, 'versionCode 7102');
    fs.writeFileSync(gradlePath, g, 'utf8');
    console.log('[patch-native] Updated android/app/build.gradle version 7.10.1 (7101)');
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
    plist = plist.replace(/(<key>CFBundleShortVersionString<\/key>\s*<string>)[^<]+(<\/string>)/, '$17.10.2$2');
    plist = plist.replace(/(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/, '$17102$2');
    fs.writeFileSync(plistPath, plist, 'utf8');
    console.log('[patch-native] Patched ios/App/App/Info.plist (v7.10.1)');
  }
}

if (target === 'android' || target === 'all') patchAndroid();
if (target === 'ios' || target === 'all') patchIos();
