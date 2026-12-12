<div align="center">
  <img src="./coldstart/assets/www/icon-192.png" alt="ColdStarter Logo" width="88" height="88" />
  <h1>ColdStarter</h1>
  <p><strong>Offline-first habits, to-dos, timed routines, Pomodoro focus with phone reminders, daily micro-journal, and optional Supabase cloud sync.</strong></p>

  <p>
    <a href="https://coldstarter.vercel.app/"><img src="https://img.shields.io/badge/Web_App-coldstarter.vercel.app-14171C?style=for-the-badge" alt="Web App" /></a>
    <a href="https://github.com/thebillybats1-glitch/coldstarter/releases/latest"><img src="https://img.shields.io/badge/Release-v1.4.2-14171C?style=for-the-badge" alt="Latest Release v1.4.2" /></a>
    <a href="https://github.com/thebillybats1-glitch/coldstarter/releases/latest/download/ColdStarter.apk"><img src="https://img.shields.io/badge/Android_APK-Download-14171C?style=for-the-badge" alt="Download Android APK" /></a>
    <a href="https://ko-fi.com/livebilly"><img src="https://img.shields.io/badge/Support-Ko--fi-14171C?style=for-the-badge" alt="Support on Ko-fi" /></a>
  </p>
</div>

---

## Downloads & Platforms

| Platform | Link | Details |
| --- | --- | --- |
| **Web & iOS PWA** | [coldstarter.vercel.app](https://coldstarter.vercel.app/) | Installable on iPhone and iPad via Safari (Share → Add to Home Screen), safe-area dark layout, and Network-First Service Worker (`coldstart-v19`). |
| **GitHub Releases** | [Latest Release (v1.4.2)](https://github.com/thebillybats1-glitch/coldstarter/releases/latest) | Versioned release notes from [CHANGELOG.md](./CHANGELOG.md) and signed `ColdStarter.apk` release asset. |
| **Signed Android APK** | [ColdStarter.apk](https://github.com/thebillybats1-glitch/coldstarter/releases/latest/download/ColdStarter.apk) | Native Android WebView shell (`minSdk 27` / `targetSdk 34`, `v2`/`v3` zipaligned) with exact `AlarmManager` notifications and deep-linking. |
| **Native iOS App** | [ios/](./ios/) | SwiftUI + `WKWebView` + `UNUserNotificationCenter` wrapper with GitHub Actions `.ipa` CI workflow. |

---

## What's New in v1.4.2

- **Unified Landing Page Redesign:** Aligned the web landing page with the One UI-inspired dark interface, rounded squircle cards, pill CTAs, and a responsive desktop/mobile dashboard preview.
- **Ko-fi Support Integration:** Added non-intrusive Ko-fi support links to the landing page navigation and footer, the desktop workspace sidebar, and the app Settings modal.
- **Interface & Ergonomics Refinements:** Consistent surface elevation, inline SVG iconography, circular to-do checkboxes, and responsive desktop sidebar + mobile pill navigation across all 5 tabs.
- **Offline PWA & Android Build:** Updated the Service Worker cache to `coldstart-v19` and bumped the Android package metadata to `v1.4.2` (`versionCode 142`).

See the full version history in [CHANGELOG.md](./CHANGELOG.md).

---

## Core Features

| Feature | Capabilities |
| --- | --- |
| **Daily Habits & Momentum Score** | Yes/No and measurable habits, interactive 7-day check-in grid, streak tracking, 14-day trend chart, and a blended Momentum Score (55% Habits · 25% Routines · 20% Journal). |
| **Pomodoro Focus & Phone Reminders** | Customizable Focus (`25m`), Short Break (`5m`), and Long Break (`15m`) timers, drift-free `Date.now()` countdown, live cross-tab pill, and recurring task-specific reminders with direct deep-links and a **Start Now** action. |
| **Timed Routines** | Step-by-step countdown player with offline Web Audio chimes and completion streak tracking. |
| **To-Dos** | Natural-language quick-add parser, priority stars, due dates, and interactive notification shade actions for **Mark Done** and **Snooze 15m**. |
| **Daily Micro-Journal** | Fast daily mood, win, and highlight logging integrated directly into the Momentum Score. |
| **Offline-First & Optional Supabase Sync** | Zero-build HTML/CSS/JS running identically on Web (`localStorage`) and Android (`SharedPreferences`), Schema v2 with `updatedAt` / `deletedAt` tombstones, Merge/Overwrite JSON backup, and optional Supabase cloud sync. |

---

## Support

If ColdStarter helps you stay consistent, you can support ongoing development on [Ko-fi](https://ko-fi.com/livebilly).
