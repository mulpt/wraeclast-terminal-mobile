import fs from 'node:fs';
import path from 'node:path';

const target = process.argv[2] || 'all';

function patchAndroid() {
  const manifestPath = path.join('android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    let xml = fs.readFileSync(manifestPath, 'utf8');
    if (!xml.includes('android.permission.INTERNET')) {
      xml = xml.replace('<application', '<uses-permission android:name="android.permission.INTERNET" />\n    <application');
    }
    if (!xml.includes('android:resizeableActivity')) {
      xml = xml.replace('<application', '<application android:resizeableActivity="true"');
    }
    fs.writeFileSync(manifestPath, xml, 'utf8');
    console.log('[patch-native] Patched AndroidManifest.xml');
  }
  const gradlePath = path.join('android', 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    let g = fs.readFileSync(gradlePath, 'utf8');
    g = g.replace(/versionName\s+"[^"]+"/, 'versionName "7.9.4"');
    g = g.replace(/versionCode\s+\d+/, 'versionCode 794');
    fs.writeFileSync(gradlePath, g, 'utf8');
    console.log('[patch-native] Updated android/app/build.gradle version 7.9.4 (794)');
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
      '$17.9.4$2'
    );
    plist = plist.replace(
      /(<key>CFBundleVersion<\/key>\s*<string>)[^<]+(<\/string>)/,
      '$1794$2'
    );
    fs.writeFileSync(plistPath, plist, 'utf8');
    console.log('[patch-native] Patched ios/App/App/Info.plist (v7.9.4)');
  }
}

if (target === 'android' || target === 'all') patchAndroid();
if (target === 'ios' || target === 'all') patchIos();
