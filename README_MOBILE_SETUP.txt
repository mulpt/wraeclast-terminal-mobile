================================================================================
WRAECLAST TERMINAL MOBILE — ANDROID (.APK) & iOS (.IPA) BUILD GUIDE
================================================================================
Bundled UI Version : WCTa1.0.9 (v7.9.4)
OTA Update Channel : https://raw.githubusercontent.com/mulpt/wraeclast-updates/main/version.json
Modules Included   : Market Terminal, Crafter & Decrafter, Item Search & Pricer,
                     Store Queue, Native CapacitorHttp Sync, Auto-OTA Updater
Mobile UI Layer    : Bitkub-style floating frosted-glass bottom nav dock,
                     compact single-row top header, zero-horizontal-scroll
                     Market List / Pricer Comps / Store Queue cards, smooth
                     root vertical scrolling, and presets removed in Crafter

--------------------------------------------------------------------------------
PART 1 — UPDATE EXISTING GITHUB REPO (mulpt/wraeclast-terminal-mobile)
--------------------------------------------------------------------------------
1. Unzip `WraeclastTerminal_Mobile_WCTa1.0.9.zip` and copy all files (including
   the hidden `.github/workflows/` folder) into your local repo folder.
2. Push to `main`:
   git add .
   git commit -m "Bundle WCTa1.0.9 (v7.9.4): mobile scroll fix + auto-OTA + Releases"
   git push

(For a brand-new repo, run `git init`, `git add .`, `git commit -m "WCTa1.0.9"`,
`git branch -M main`, `git remote add origin <repo-url>`, `git push -u origin main`.)

--------------------------------------------------------------------------------
PART 2 — ONE-TAP ANDROID .APK DOWNLOAD (NO UNZIPPING NEEDED)
--------------------------------------------------------------------------------
1. Pushing to `main` automatically starts "Build Android APK" (~3-4 minutes).
2. Once green, download the APK directly on your Android phone (no unzip):
   https://github.com/mulpt/wraeclast-terminal-mobile/releases/latest/download/WraeclastTerminal-latest.apk
3. Tap the downloaded APK to install (enable "Install unknown apps" if asked).
   (A 30-day backup artifact is also uploaded under Actions -> Summary.)

--------------------------------------------------------------------------------
PART 3 — iOS APP (OPTIONAL — PERSONAL SIDELOADING)
--------------------------------------------------------------------------------
1. On GitHub -> Actions -> "Build iOS Unsigned IPA (Personal Sideload)"
   -> click "Run workflow" (~6-8 minutes).
2. Download directly from the `ios-latest` release:
   https://github.com/mulpt/wraeclast-terminal-mobile/releases/download/ios-latest/WraeclastTerminal-latest-unsigned.ipa
3. Sign and install via Sideloadly, AltStore, or SideStore (free Apple ID
   refreshes every 7 days), or run `npm install && npm run ios:setup && npm run ios:open`
   in Xcode on macOS.

--------------------------------------------------------------------------------
PART 4 — AUTOMATIC FUTURE UI UPDATES (ZERO REBUILDS!)
--------------------------------------------------------------------------------
Whenever you push a newer `wraeclast-terminal.html` + `version.json` to
`mulpt/wraeclast-updates` (the exact same repo used by Windows & macOS):
- Simply open Wraeclast Terminal on Android — about 5 seconds after launch,
  the app silently checks `version.json`, verifies SHA-256, saves the bundle,
  and reloads automatically.
- You can toggle `Auto-Update UI on Launch` anytime inside the Gear Menu, or
  tap the version pill manually to check or rollback to bundled v7.9.4.
