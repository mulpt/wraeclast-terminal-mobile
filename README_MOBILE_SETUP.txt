================================================================================
WRAECLAST TERMINAL MOBILE — ANDROID (.APK) & iOS (.IPA) BUILD GUIDE
================================================================================
Bundled UI Version : WCTa1.0.7 (v7.9.2)
OTA Update Channel : https://raw.githubusercontent.com/mulpt/wraeclast-updates/main/version.json
Modules Included   : Market Terminal, Crafter & Decrafter, Item Search & Pricer,
                     Store Queue, Native CapacitorHttp Sync, Mobile OTA Updater

--------------------------------------------------------------------------------
PART 1 — UPLOAD REPO TO GITHUB (ONE-TIME SETUP)
--------------------------------------------------------------------------------
1. Create a new GitHub repo (e.g. `mulpt/wraeclast-terminal-mobile`).
2. Unzip `WraeclastTerminal_Mobile_WCTa1.0.7.zip`.
3. Push all files (including the hidden `.github/workflows/` folder!) to `main`:
   git init
   git add .
   git commit -m "Wraeclast Terminal Mobile v7.9.2 (WCTa1.0.7)"
   git branch -M main
   git remote add origin https://github.com/mulpt/wraeclast-terminal-mobile.git
   git push -u origin main

--------------------------------------------------------------------------------
PART 2 — GET YOUR ANDROID .APK (NO ANDROID STUDIO NEEDED)
--------------------------------------------------------------------------------
1. Open your repo on GitHub -> Actions -> "Build Android APK" -> Run workflow.
2. Wait ~3-4 minutes until the green checkmark appears.
3. Download artifact `WraeclastTerminal-WCTa1.0.7-android-apk` and unzip it.
4. Transfer `WraeclastTerminal-WCTa1.0.7-android.apk` to your Android phone and
   tap to install (allow "Install unknown apps" if prompted).

--------------------------------------------------------------------------------
PART 3 — GET YOUR iOS APP (PERSONAL SIDELOADING — 2 OPTIONS)
--------------------------------------------------------------------------------
OPTION A — Cloud Unsigned .IPA + Sideloadly / AltStore / SideStore:
1. Open GitHub -> Actions -> "Build iOS Unsigned IPA (Personal Sideload)"
   -> click "Run workflow".
2. Wait ~6-8 minutes, then download `WraeclastTerminal-WCTa1.0.7-ios-ipa`.
3. Unzip to get `WraeclastTerminal-WCTa1.0.7-ios-unsigned.ipa`.
4. Install onto your iPhone/iPad using Sideloadly or AltStore / SideStore with
   your free Apple ID.
5. On iPhone: Settings -> General -> VPN & Device Management -> Trust your Apple ID.

OPTION B — Direct USB Install via Xcode on macOS:
1. In the unzipped folder, run:
   npm install
   npm run ios:setup
   npm run ios:open
2. In Xcode: select App -> Signing & Capabilities -> choose your Apple ID Team.
3. Plug in your iPhone/iPad, select it at the top of Xcode, and press Cmd+R.

--------------------------------------------------------------------------------
PART 4 — FUTURE UI UPDATES (ZERO REBUILDS!)
--------------------------------------------------------------------------------
Whenever you push a new `wraeclast-terminal.html` + `version.json` to
`mulpt/wraeclast-updates` (the exact same repo your Desktop app uses):
- Tap the bottom-right `v7.9.2` pill inside your Android or iOS app.
- Tap "Check Now" -> "Update Now".
- The app verifies SHA-256 and updates in-place with 1-tap rollback support.
