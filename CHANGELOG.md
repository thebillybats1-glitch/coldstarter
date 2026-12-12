# Changelog

All notable changes to **ColdStarter** are documented in this file.

## [v1.4.2] - 2026-12-12 — Unified Landing Page Redesign & Ko-fi Support

- **Landing Page Redesign:** Unified the homepage with the current app interface, updated CTA hierarchy, and built a responsive dashboard preview mockup.
- **Ko-fi Support Integration:** Added non-intrusive Ko-fi support links (`https://ko-fi.com/livebilly`) to the landing page navbar/footer, desktop workspace sidebar, and app Settings modal.
- **PWA & Android Build:** Bumped Service Worker cache to `coldstart-v19` and updated the Android APK to `v1.4.2` (`versionCode 142`).

## [v1.4.1] - 2026-12-12 — One UI Dark Multi-Accent Redesign & Android v1.4.1

- **One UI Dark Matte Surfaces & Squircle Cards:** Updated the app canvas to deep obsidian (`#0E0D14`), elevated matte charcoal (`#1C1C20`) squircle cards (`22px` radius, `18px` compact tiles, pill-shaped buttons/inputs), subtle surface borders (`rgba(255,255,255,0.04)`), and removed all radial-gradient glows and gold card outlines across the Momentum Score hero and Pomodoro Focus cards.
- **Semantic Multi-Accent Color System:** Replaced monochrome gold chrome with dedicated per-tab accents across all 5 views — Mint Teal (`#5CE1E6`) for Habits & Streaks, Coral Red (`#F97068`) for To-Dos & due reminders, Sky Blue (`#6EC1FF`) for Pomodoro & Routines, Soft Periwinkle (`#9B8CFF`) for Journal & Moods, and Warm Gold (`#F5B942`) reserved strictly for Momentum Score & Priority Stars — paired with crisp white (`#F2F2F7`) primary CTAs and responsive desktop sidebar + mobile pill navigation.
- **Zero-Emoji Iconography & Component Refinements:** Replaced all remaining UI emojis across all 5 tabs with crisp solid inline SVGs, upgraded Habits and Score stat cards to One UI summary tiles, and switched To-Do checkboxes to `20px` circular outlines with muted grey completed fill and strikethrough text.
- **Android v1.4.1 & Instant PWA Cache Refresh (`coldstart-v18`):** Bumped Android APK metadata from `1.0.0` (`versionCode 1`) to `1.4.1` (`versionCode 141`) and incremented the offline Service Worker precache to `coldstart-v18`.

## [v1.4.0] - 2026-12-10 — Smart Natural-Language Quick-Add & Interactive Notification Actions

- **Smart Natural-Language Task Parser (`smartTaskParser.ts` / `smartTaskParser.js`):** Zero-dependency, offline-first parser supporting relative days (`tdy`, `today`, `tmrw`, `tmr`, `tomorrow`, `tonight` defaulting to `20:00`), upcoming weekdays (`mon`–`sun`), explicit times (`8pm`, `8:30pm`, `at 8`, `20:00`, `8am`, `noon`, `midnight`) with smart next-day rollover when a time has passed today, relative offsets (`in 15m`, `in 20 mins`, `in 2h`, `in 1hr`, `in 1h 30m`), `#tag` / `!priority` extraction, and conversational prefix stripping (`remind me to`, `reminder to`, `to`).
- **Live Inline Highlighted Quick-Add & Preview Bar:** Upgraded the To-Dos input with a scroll-synchronized overlay backdrop rendering warm-gold (`#f5b942`) inline token pills while typing, a live confirmation strip showing the cleaned task title, scheduled date/time, extracted tags, and a one-tap **Clear ✕** override, plus an **Edit To-Do** modal for modifying due dates, reminder times, tags, and priority.
- **Interactive Notification Shade Actions ("Mark Done" & "Snooze 15m"):**
  - **Android (`ColdStarter.apk`):** Added high-importance `coldstart_reminders` notification channel with background `BroadcastReceiver` actions (**Mark Done** and **Snooze 15m**) that update persisted `SharedPreferences` task state, dismiss notifications, and reschedule Doze-safe exact alarms (`AlarmManager.setAlarmClock` / `setExactAndAllowWhileIdle`) directly from the shade without opening the app — plus `BootReceiver` reboot restoration and `onResume` WebView state sync.
  - **iOS (`UNUserNotificationCenter`) & Web PWA (`coldstart-v17`):** Added matching `COLDSTART_TASK_REMINDER` background actions (`MARK_DONE`, `SNOOZE_15M`), deterministic 32-bit notification IDs across create/edit/complete/delete, and a dedicated platform-guarded `notificationService` with Service Worker & foreground fallback.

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
