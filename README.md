<div align="center">
  <img src="./coldstart/assets/www/icon-192.png" alt="ColdStarter Logo" width="88" height="88" />
  <h1>ColdStarter</h1>
  <p><strong>100% offline-first habits, to-dos, timed routines, customizable Pomodoro focus with phone reminders, daily micro-journal, and optional Supabase cloud sync.</strong></p>

  <p>
    <a href="https://coldstarter.vercel.app/"><strong>🌐 Open Web App (PWA)</strong></a>
    &nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="https://github.com/thebillybats1-glitch/coldstarter/releases/latest"><strong>🏷️ Latest Release (v1.4.1)</strong></a>
    &nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="https://coldstarter.vercel.app/ColdStarter.apk"><strong>📱 Download Android APK</strong></a>
    &nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="./CHANGELOG.md"><strong>📝 Changelog</strong></a>
  </p>
</div>

---

## Live Links & Downloads

| Platform | Link | Notes |
| --- | --- | --- |
| **Web & iOS PWA** | https://coldstarter.vercel.app/ | Installable on iPhone/iPad (**Safari → Share → Add to Home Screen**), full safe-area AMOLED support & Network-First Service Worker (`coldstart-v18`) |
| **GitHub Releases** | [Latest Release (v1.4.1)](https://github.com/thebillybats1-glitch/coldstarter/releases/latest) | Tagged release notes from [CHANGELOG.md](./CHANGELOG.md) + downloadable `ColdStarter.apk` asset |
| **Android APK (Signed)** | [Download ColdStarter.apk](https://coldstarter.vercel.app/ColdStarter.apk) | Native Android WebView shell (`minSdk 27` / `targetSdk 34`) with exact `AlarmManager` notifications & deep-linking |
| **Native iOS App (Swift)** | [ios/](./ios/) · [GitHub Actions IPA](../../actions/workflows/ios-build.yml) | Native SwiftUI + `WKWebView` + `UNUserNotificationCenter` wrapper with automatic macOS `.ipa` CI build |
| **Direct Repo APK** | [coldstart/assets/www/ColdStarter.apk](./coldstart/assets/www/ColdStarter.apk) | Latest signed Android release build (`v2`/`v3` zipaligned) |

---

## What's New in v1.4.1

- **One UI Dark Multi-Accent Redesign:** Updated all 5 tabs with a deep obsidian canvas (`#0E0D14`), matte charcoal squircle cards (`#1C1C20`), subtle surface elevation, and semantic tab accents — Mint Teal (`#5CE1E6`) for Habits & Streaks, Coral Red (`#F97068`) for To-Dos, Sky Blue (`#6EC1FF`) for Pomodoro & Routines, Soft Periwinkle (`#9B8CFF`) for Journal & Moods, and Warm Gold (`#F5B942`) for Momentum Score & Priority Stars — paired with responsive desktop sidebar + mobile pill navigation.
- **Solid Inline SVGs & Circular To-Do Checkboxes:** Replaced all remaining UI emojis across all 5 tabs with solid inline SVGs, upgraded Habits and Score stat cards to One UI summary tiles, and switched To-Do checkboxes to `20px` circular outlines with muted grey completed states.
- **Android APK v1.4.1 & Service Worker `coldstart-v18`:** Bumped Android `versionName` to `1.4.1` (`versionCode 141`) and incremented the offline Service Worker cache to `coldstart-v18`.

See full release history in [CHANGELOG.md](./CHANGELOG.md).

---

## Features

- **Daily Habits & Momentum Score:** Yes/No and measurable daily habits with 7-day interactive check-ins, streaks, 14-day trend chart, and a blended Momentum Score (55% Habits · 25% Routines · 20% Journal).
- **Pomodoro Focus & Consistency Reminders:**
  - Customizable Focus (`25m`), Short Break (`5m`), and Long Break (`15m`) durations (`1–120` min) with automatic Long Break every 4 focus sessions and optional auto-start toggles.
  - Drift-free timestamp (`Date.now()`) countdown that stays accurate in the background and shows a clickable live pill across tabs.
  - **Task-Specific Phone Reminders:** Schedule recurring reminders (e.g., *"Read · 15m · Mon–Fri at 8:00 PM"*). Tapping the notification opens directly to that Pomodoro task, or tap **Start Now** to launch immediately.
- **Timed Routines:** Step-by-step countdown player with offline Web Audio chimes and completion streaks.
- **To-Dos & Daily Micro-Journal:** Priority-starred tasks with due dates, plus a 30-second daily mood & highlight journal.
- **Quick Start Guide:** Interactive 4-step walkthrough for new users + live dismissible Today checklist (re-openable anytime from Settings).
- **Offline-First Storage & Optional Cloud Sync:**
  - Zero-build vanilla HTML/CSS/JS running identically on Web (`localStorage`) and Android WebView (`window.ColdStartBridge` → `SharedPreferences`).
  - Sync-safe Schema v2 with `updatedAt` timestamps, soft-delete tombstones (`deletedAt`), and deterministic `mergeStates(local, remote)`.
  - Built-in **Merge** / **Overwrite** JSON backup and optional zero-dependency **Supabase Cloud Sync**.

---

## Project Structure

```text
├── README.md
├── CHANGELOG.md                      # Versioned release notes (v1.0.0 – v1.4.1)
├── vercel.json                       # Static Vercel deployment + no-cache headers for sw.js & index.html
├── .github/workflows/
│   ├── ios-build.yml                 # macOS CI workflow building ColdStart-iOS-unsigned.ipa via XcodeGen
│   └── release.yml                   # Auto-publishes GitHub Releases with ColdStarter.apk on v* tags
├── ios/                              # Native iOS wrapper (SwiftUI + WKWebView + UNUserNotificationCenter)
│   ├── project.yml                   # XcodeGen project definition (bundles ../coldstart/assets/www)
│   └── ColdStart/
│       ├── Info.plist
│       ├── Assets.xcassets/          # 1024×1024 AppIcon & AMOLED LaunchBackground
│       └── Sources/
│           ├── ColdStartApp.swift    # SwiftUI entry point + notification delegate setup
│           ├── ColdStartWebView.swift# WKWebView + window.ColdStartBridge JS bridge
│           └── NotificationManager.swift # Recurring UNCalendarNotificationTrigger & Start Now deep-links
└── coldstart/
    ├── AndroidManifest.xml           # Permissions (INTERNET, POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, BOOT_COMPLETED)
    ├── apktool.yml                   # minSdkVersion 27, targetSdkVersion 34
    ├── res/                          # Launcher icons & AMOLED black theme
    ├── smali/app/coldstart/android/
    │   ├── MainActivity.smali        # WebView shell + cold/warm notification deep-linking
    │   ├── ColdStartBridge.smali     # JS ↔ SharedPreferences & native notification bridge
    │   ├── ReminderScheduler.smali   # Native AlarmManager + NotificationManager engine
    │   ├── ReminderReceiver.smali    # Fires scheduled reminders & reschedules recurring alarms
    │   └── BootReceiver.smali        # Restores scheduled reminders after phone reboot
    └── assets/www/
        ├── index.html                # Strict CSP PWA shell
        ├── styles.css                # AMOLED black (#000000) & warm gold (#f5b942) theme
        ├── app.js                    # Core UI, Schema v2, merge engine & Quick Start Guide
        ├── smartTaskParser.js        # Zero-dependency natural-language task & reminder parser
        ├── notificationService.js    # Platform-guarded interactive task notification service
        ├── pomodoro.js               # Timestamp Pomodoro engine & Consistency Reminders UI
        ├── sync.js                   # Zero-dependency Supabase Auth + PostgREST sync client
        ├── sw.js                     # Offline-first Service Worker + notificationclick deep-links
        ├── manifest.json             # Standalone PWA manifest
        ├── icon-192.png / icon-512.png
        └── ColdStarter.apk           # Published signed Android APK
```

---

## Local Development & Android Build

### Run Web PWA Locally
```powershell
python -m http.server 8080 --directory coldstart\assets\www
```
Open `http://localhost:8080/index.html`.

### Rebuild & Sign Android APK
```powershell
# Move published APK out before rebuilding so apktool does not nest it inside assets/www/
Remove-Item -ErrorAction SilentlyContinue coldstart\assets\www\ColdStarter.apk

java -jar apktool_3.0.3.jar b coldstart -o ColdStarter-unsigned.apk
java -jar uber-apk-signer.jar -a ColdStarter-unsigned.apk --overwrite
Move-Item -Force ColdStarter-unsigned.apk ColdStarter-aligned-debugSigned.apk
Copy-Item -Force ColdStarter-aligned-debugSigned.apk coldstart\assets\www\ColdStarter.apk

# Install onto a connected Android device via USB Debugging
.\platform-tools\adb.exe install -r ColdStarter-aligned-debugSigned.apk
```

### Build Native iOS App (macOS / GitHub Actions)
- **Option 1 — Instant iPhone Install (No Mac Required):** Open https://coldstarter.vercel.app/ in **Safari** on your iPhone → tap **Share (`⎋`)** → **Add to Home Screen**.
- **Option 2 — GitHub Actions Unsigned `.ipa`:** Open the **Actions** tab on GitHub → **Build iOS App (.ipa)** → download `ColdStart-iOS-unsigned.ipa` (sideload with AltStore / SideStore / Sideloadly).
- **Option 3 — Local Xcode on macOS:**
  ```bash
  brew install xcodegen
  cd ios && xcodegen generate
  open ColdStart.xcodeproj
  ```
