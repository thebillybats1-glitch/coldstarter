<div align="center">
  <img src="./coldstart/assets/www/icon-192.png" alt="ColdStart Logo" width="88" height="88" />
  <h1>ColdStart</h1>
  <p><strong>100% offline-first habits, to-dos, timed routines, customizable Pomodoro focus with phone reminders, daily micro-journal, and optional Supabase cloud sync.</strong></p>

  <p>
    <a href="https://coldstart0.vercel.app/"><strong>🌐 Open Web App (PWA)</strong></a>
    &nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="https://coldstart0.vercel.app/ColdStart.apk"><strong>📱 Download Android APK</strong></a>
    &nbsp;&nbsp;·&nbsp;&nbsp;
    <a href="./coldstart/assets/www/ColdStart.apk"><strong>📦 APK in Repo</strong></a>
  </p>
</div>

---

## Live Links & Downloads

| Platform | Link | Notes |
| --- | --- | --- |
| **Web & iOS PWA** | https://coldstart0.vercel.app/ | Installable on iPhone/iPad (**Safari → Share → Add to Home Screen**), full safe-area AMOLED support & offline Service Worker (`coldstart-v9`) |
| **Android APK (Signed)** | [Download ColdStart.apk](https://coldstart0.vercel.app/ColdStart.apk) | Native Android WebView shell (`minSdk 27` / `targetSdk 34`) with native `AlarmManager` notifications & deep-linking |
| **Native iOS App (Swift)** | [ios/](./ios/) · [GitHub Actions IPA](../../actions/workflows/ios-build.yml) | Native SwiftUI + `WKWebView` + `UNUserNotificationCenter` wrapper with automatic macOS `.ipa` CI build |
| **Direct GitHub APK** | [coldstart/assets/www/ColdStart.apk](./coldstart/assets/www/ColdStart.apk) | Latest signed Android release build (`v2`/`v3` zipaligned) |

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
├── vercel.json                       # Zero-build static deployment (outputDirectory: coldstart/assets/www)
├── .github/workflows/ios-build.yml   # macOS CI workflow building ColdStart-iOS-unsigned.ipa via XcodeGen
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
        ├── pomodoro.js               # Timestamp Pomodoro engine & Consistency Reminders UI
        ├── sync.js                   # Zero-dependency Supabase Auth + PostgREST sync client
        ├── sw.js                     # Offline-first Service Worker + notificationclick deep-links
        ├── manifest.json             # Standalone PWA manifest
        ├── icon-192.png / icon-512.png
        └── ColdStart.apk             # Published signed Android APK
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
Remove-Item -ErrorAction SilentlyContinue coldstart\assets\www\ColdStart.apk

java -jar apktool_3.0.3.jar b coldstart -o ColdStart-unsigned.apk
java -jar uber-apk-signer.jar --apks ColdStart-unsigned.apk --out .
Move-Item -Force ColdStart-unsigned-aligned-debugSigned.apk ColdStart-aligned-debugSigned.apk
Copy-Item -Force ColdStart-aligned-debugSigned.apk coldstart\assets\www\ColdStart.apk

# Install onto a connected Android device via USB Debugging
.\platform-tools\adb.exe install -r ColdStart-aligned-debugSigned.apk
```

### Build Native iOS App (macOS / GitHub Actions)
- **Option 1 — Instant iPhone Install (No Mac Required):** Open https://coldstart0.vercel.app/ in **Safari** on your iPhone → tap **Share (`⎋`)** → **Add to Home Screen**.
- **Option 2 — GitHub Actions Unsigned `.ipa`:** Open the **Actions** tab on GitHub → **Build iOS App (.ipa)** → download `ColdStart-iOS-unsigned.ipa` (sideload with AltStore / SideStore / Sideloadly).
- **Option 3 — Local Xcode on macOS:**
  ```bash
  brew install xcodegen
  cd ios && xcodegen generate
  open ColdStart.xcodeproj
  ```
