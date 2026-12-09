# Changelog

All notable changes to **ColdStarter** are documented in this file.

## [v1.3.0] - 2026-12-09 — ColdStarter Rebrand, Home Page & Instant Auth

- **ColdStarter Rebrand & Live Web Domain:** Updated web PWA titles/manifest, Android launcher label, iOS display name, APK filename (`ColdStarter.apk`), and links to [`https://coldstarter.vercel.app/`](https://coldstarter.vercel.app/).
- **New Home Page (`#landing-view`):** Added a clean AMOLED-black & warm-gold home page with concise intro copy, desktop + mobile showcase preview, *Any screen* and *Features* cards, and direct `ColdStarter.apk` download. Android WebView, iOS WKWebView, installed PWAs, and already-signed-in web sessions automatically skip straight into the app workspace.
- **Zero-Email Instant Sign Up & Tabbed Auth Screen:** Added full-screen **Sign in | Create account** tabs with `Email + Password` auth (`POST /auth/v1/signup` & `POST /auth/v1/token?grant_type=password`), password show/hide toggle, password recovery, and dynamic Google OAuth detection.
- **Locked Backend Configuration:** Removed the user-facing `Supabase Project Settings` UI from the Auth screen and Settings modal, locking Supabase credentials inside `coldstart/assets/www/sync.js`.
- **Instant PWA Updates (`coldstart-v14`):** Switched HTML/CSS/JS/JSON fetches in `sw.js` to **Network-First with Cache Fallback**, registered `sw.js` with `updateViaCache: "none"`, and added Vercel `no-cache` headers for `/sw.js` and `/index.html`, plus tab favicon and anchor scroll-margin polish.

## [v1.2.0] - 2026-12-08 — Security Hardening & Exact Android Alarms

- **Security Hardening:** Restricted WebView navigation in `ColdStartWebViewClient` to `file:///android_asset/www/`, disabled Android backups (`allowBackup="false"`), locked strict `WebSettings`, added hex color sanitization (`sanitizeHexColor`), enforced a 2 MB JSON backup size cap, and added a Postgres `CHECK` constraint on `public.coldstart_sync`.
- **Reliable On-Time Android Alarms:** Upgraded `ReminderScheduler` to `AlarmManager.setAlarmClock` with exact-alarm & reboot (`BootReceiver`) rescheduling so focus notifications fire on time even in Android Doze mode.

## [v1.1.0] - 2026-12-08 — Pomodoro Timer, Task Reminders, Quick Start & iOS App

- **Pomodoro Focus Engine:** Drift-free timestamp (`Date.now()`) countdown with customizable Focus (`25m`), Short Break (`5m`), and Long Break (`15m`) durations, 4-session Long Break cycles, auto-start toggles, and persistent topbar live timer pill.
- **Consistency Reminders:** Task-specific recurring alarms that deep-link straight into the linked Pomodoro duration (plus `"Start Now"` notification action).
- **Quick Start Guide:** Interactive 4-step walkthrough and live Today checklist for new users.
- **Native iOS App & Safari PWA:** Added `ios/` SwiftUI + `WKWebView` + `UNUserNotificationCenter` wrapper with GitHub Actions `.ipa` build workflow and iPhone Safari PWA install guide.

## [v1.0.0] - 2026-12-08 — Offline-First PWA & Supabase Cloud Sync

- Converted the zero-build web shell (`coldstart/assets/www/`) into an installable offline PWA with Schema v2 (`updatedAt` timestamps, soft-delete tombstones `deletedAt`, and deterministic `mergeStates`), Merge/Overwrite JSON backup import, and zero-dependency Supabase PostgREST sync.
