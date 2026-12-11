(() => {
  "use strict";

  const RUNTIME_STORAGE_KEY = "coldstart_pomodoro_runtime";
  const FIRED_STORAGE_KEY = "coldstart_pomo_fired_reminders";
  const DAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const DEFAULT_SETTINGS = {
    focusMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    longBreakEvery: 4,
    autoStartBreaks: false,
    autoStartFocus: false
  };

  const PHASES = {
    focus: {
      id: "focus",
      label: "Focus Session",
      shortLabel: "Focus",
      accent: "#6EC1FF",
      glow: "transparent"
    },
    short_break: {
      id: "short_break",
      label: "Short Break",
      shortLabel: "Short Break",
      accent: "#5CE1E6",
      glow: "transparent"
    },
    long_break: {
      id: "long_break",
      label: "Long Break",
      shortLabel: "Long Break",
      accent: "#9B8CFF",
      glow: "transparent"
    }
  };

  const POMO_ICONS = {
    target: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6Zm0 3.5a2.5 2.5 0 1 0 2.5 2.5A2.5 2.5 0 0 0 12 9.5Z"></path></svg>`,
    x: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"></path></svg>`,
    clock: `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.6 13.6a1 1 0 0 1-1.4 0l-2.9-2.9a1 1 0 0 1-.3-.7V7a1 1 0 1 1 2 0v4.6l2.6 2.6a1 1 0 0 1 0 1.4Z"></path></svg>`,
    edit: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>`,
    bolt: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M13.3 2.4a1 1 0 0 1 1.7.7v6.4h4.5a1 1 0 0 1 .8 1.6l-8.6 11a1 1 0 0 1-1.7-.7V15H5.5a1 1 0 0 1-.8-1.6l8.6-11Z"></path></svg>`,
    play: `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.5 4.9a1.2 1.2 0 0 1 1.82-1.02l10.2 6.1a1.2 1.2 0 0 1 0 2.04l-10.2 6.1A1.2 1.2 0 0 1 7.5 17.1V4.9Z"></path></svg>`,
    pause: `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2"></rect><rect x="14" y="4.5" width="4" height="15" rx="1.2"></rect></svg>`,
    reset: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path></svg>`,
    skip: `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M5 5.2a1 1 0 0 1 1.54-.84l8.8 5.8a1 1 0 0 1 0 1.68l-8.8 5.8A1 1 0 0 1 5 16.8V5.2ZM17 5a1 1 0 0 1 2 0v14a1 1 0 1 1-2 0V5Z"></path></svg>`,
    settings: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 15.2a3.2 3.2 0 1 1 3.2-3.2 3.2 3.2 0 0 1-3.2 3.2Zm7.4-2.2a7.5 7.5 0 0 0 0-2l2-1.5a.5.5 0 0 0 .12-.64l-1.9-3.28a.5.5 0 0 0-.6-.22l-2.36.95a7.4 7.4 0 0 0-1.72-1l-.36-2.5a.5.5 0 0 0-.5-.42h-3.8a.5.5 0 0 0-.5.42l-.36 2.5a7.4 7.4 0 0 0-1.72 1l-2.36-.95a.5.5 0 0 0-.6.22L2.48 8.86a.5.5 0 0 0 .12.64l2 1.5a7.5 7.5 0 0 0 0 2l-2 1.5a.5.5 0 0 0-.12.64l1.9 3.28a.5.5 0 0 0 .6.22l2.36-.95a7.4 7.4 0 0 0 1.72 1l.36 2.5a.5.5 0 0 0 .5.42h3.8a.5.5 0 0 0 .5-.42l.36-2.5a7.4 7.4 0 0 0 1.72-1l2.36.95a.5.5 0 0 0 .6-.22l1.9-3.28a.5.5 0 0 0-.12-.64l-2-1.5Z"></path></svg>`,
    bell: `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2a6.5 6.5 0 0 0-6.5 6.5v3.25l-1.36 2.72A1 1 0 0 0 5.03 16h13.94a1 1 0 0 0 .89-1.53L18.5 11.75V8.5A6.5 6.5 0 0 0 12 2Zm-2.5 16a2.5 2.5 0 0 0 5 0h-5Z"></path></svg>`,
    plus: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`
  };

  let hooks = {
    getSettings: () => ({ ...DEFAULT_SETTINGS }),
    isSoundEnabled: () => true,
    savePomodoroSettings: () => {},
    getReminders: () => [],
    getHabits: () => [],
    saveReminder: () => {},
    toggleReminder: () => {},
    deleteReminder: () => {},
    openModal: () => {},
    closeModal: () => {},
    showToast: () => {},
    onViewUpdate: () => {},
    onOpenPomodoro: () => {}
  };

  let ticker = null;
  let webReminderTimer = null;
  let settingsOpen = false;
  let alertBanner = null; // { title, body, phase }
  let runtime = createInitialRuntime();

  /* -------------------- Helpers -------------------- */
  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function clampMinutes(val, fallback) {
    const num = Math.round(Number(val));
    if (!Number.isFinite(num)) return fallback;
    return Math.max(1, Math.min(120, num));
  }

  function normalizeSettings(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    return {
      focusMin: clampMinutes(src.focusMin, DEFAULT_SETTINGS.focusMin),
      shortBreakMin: clampMinutes(src.shortBreakMin, DEFAULT_SETTINGS.shortBreakMin),
      longBreakMin: clampMinutes(src.longBreakMin, DEFAULT_SETTINGS.longBreakMin),
      longBreakEvery: 4,
      autoStartBreaks: Boolean(src.autoStartBreaks),
      autoStartFocus: Boolean(src.autoStartFocus)
    };
  }

  function getSettings() {
    return normalizeSettings(hooks.getSettings ? hooks.getSettings() : DEFAULT_SETTINGS);
  }

  function phaseDurationMs(phase, settings = getSettings()) {
    if (phase === "short_break") return settings.shortBreakMin * 60 * 1000;
    if (phase === "long_break") return settings.longBreakMin * 60 * 1000;
    const focusMin =
      runtime && runtime.activeTask && runtime.taskDurationMin
        ? clampMinutes(runtime.taskDurationMin, settings.focusMin)
        : settings.focusMin;
    return focusMin * 60 * 1000;
  }

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function formatTime12h(hhmm) {
    const parts = String(hhmm || "09:00").split(":").map(Number);
    const h = Number.isFinite(parts[0]) ? parts[0] : 9;
    const m = Number.isFinite(parts[1]) ? parts[1] : 0;
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  function formatDaysSummary(days) {
    const arr = Array.isArray(days) ? [...days].sort((a, b) => a - b) : [];
    if (arr.length === 0 || arr.length === 7) return "Every day";
    if (arr.length === 5 && arr.join(",") === "1,2,3,4,5") return "Mon–Fri";
    if (arr.length === 2 && arr.join(",") === "0,6") return "Weekends";
    return arr.map(d => DAY_NAMES[d] || "").filter(Boolean).join(", ");
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createInitialRuntime() {
    const dur = DEFAULT_SETTINGS.focusMin * 60 * 1000;
    return {
      phase: "focus",
      running: false,
      endAt: null,
      remainingMs: dur,
      totalMs: dur,
      completedInCycle: 0,
      completedToday: 0,
      activeTask: "",
      taskDurationMin: null,
      date: todayKey()
    };
  }

  function saveRuntime() {
    try {
      localStorage.setItem(RUNTIME_STORAGE_KEY, JSON.stringify(runtime));
    } catch (_) {}
  }

  function loadRuntime() {
    const settings = getSettings();
    const today = todayKey();
    try {
      const raw = localStorage.getItem(RUNTIME_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && PHASES[parsed.phase]) {
          const isSameDay = parsed.date === today;
          const activeTask = typeof parsed.activeTask === "string" ? parsed.activeTask : "";
          const taskDurationMin =
            activeTask && typeof parsed.taskDurationMin === "number" && parsed.taskDurationMin > 0
              ? clampMinutes(parsed.taskDurationMin, settings.focusMin)
              : null;
          runtime = {
            phase: parsed.phase,
            running: Boolean(parsed.running && typeof parsed.endAt === "number"),
            endAt: typeof parsed.endAt === "number" ? parsed.endAt : null,
            remainingMs:
              typeof parsed.remainingMs === "number" && Number.isFinite(parsed.remainingMs)
                ? Math.max(0, parsed.remainingMs)
                : settings.focusMin * 60 * 1000,
            totalMs:
              typeof parsed.totalMs === "number" && parsed.totalMs > 0
                ? parsed.totalMs
                : settings.focusMin * 60 * 1000,
            completedInCycle: Math.max(0, Math.min(4, Number(parsed.completedInCycle) || 0)),
            completedToday: isSameDay ? Math.max(0, Number(parsed.completedToday) || 0) : 0,
            activeTask,
            taskDurationMin,
            date: today
          };
          if (runtime.running) {
            startTicker();
            tick();
          }
          return;
        }
      }
    } catch (_) {}

    const dur = settings.focusMin * 60 * 1000;
    runtime = {
      phase: "focus",
      running: false,
      endAt: null,
      remainingMs: dur,
      totalMs: dur,
      completedInCycle: 0,
      completedToday: 0,
      activeTask: "",
      taskDurationMin: null,
      date: today
    };
  }

  /* -------------------- Native Android Bridge Helpers -------------------- */
  function isNativeAndroid() {
    return Boolean(window.ColdStartBridge && typeof window.ColdStartBridge.syncReminders === "function");
  }

  function getAndroidReliabilityStatus() {
    if (!isNativeAndroid() || window.ColdStartBridge.platform === "ios") {
      return { show: false, exactAlarms: true, ignoringBattery: true };
    }
    let exactAlarms = true;
    let ignoringBattery = true;
    try {
      if (typeof window.ColdStartBridge.canScheduleExactAlarms === "function") {
        exactAlarms = Boolean(window.ColdStartBridge.canScheduleExactAlarms());
      }
    } catch (_) {}
    try {
      if (typeof window.ColdStartBridge.isIgnoringBatteryOptimizations === "function") {
        ignoringBattery = Boolean(window.ColdStartBridge.isIgnoringBatteryOptimizations());
      }
    } catch (_) {}
    return {
      show: !exactAlarms || !ignoringBattery,
      exactAlarms,
      ignoringBattery
    };
  }

  function getNotificationPermissionState() {
    if (isNativeAndroid()) {
      try {
        if (typeof window.ColdStartBridge.hasNotificationPermission === "function") {
          return window.ColdStartBridge.hasNotificationPermission() ? "granted" : "default";
        }
      } catch (_) {}
      return "granted";
    }
    if (typeof Notification !== "undefined" && typeof location !== "undefined" && location.protocol.startsWith("http")) {
      return Notification.permission;
    }
    return "unsupported";
  }

  async function requestNotificationPermission() {
    if (isNativeAndroid()) {
      try {
        if (typeof window.ColdStartBridge.requestNotificationPermission === "function") {
          const res = window.ColdStartBridge.requestNotificationPermission();
          if (res === "granted") hooks.showToast("Phone notifications enabled ✓");
          else if (res === "prompted") hooks.showToast("Allow notifications on your phone prompt");
          hooks.onViewUpdate();
          return res;
        }
      } catch (_) {}
      return "granted";
    }
    try {
      if (typeof Notification === "undefined" || !location.protocol.startsWith("http")) {
        hooks.showToast("In-app visual & sound alerts are active");
        return "unsupported";
      }
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        hooks.showToast("Browser notifications enabled ✓");
      } else {
        hooks.showToast("Browser notifications blocked — in-app alerts still active");
      }
      hooks.onViewUpdate();
      return perm;
    } catch (_) {
      return "denied";
    }
  }

  function scheduleNativeSessionEnd() {
    if (!isNativeAndroid() || typeof window.ColdStartBridge.scheduleSessionEnd !== "function") return;
    if (!runtime.running || runtime.phase !== "focus" || typeof runtime.endAt !== "number") return;
    const settings = getSettings();
    const isLongBreakNext = runtime.completedInCycle + 1 >= settings.longBreakEvery;
    const breakMin = isLongBreakNext ? settings.longBreakMin : settings.shortBreakMin;
    const taskName = runtime.activeTask || "Pomodoro";
    try {
      window.ColdStartBridge.scheduleSessionEnd(taskName, Math.round(runtime.endAt), breakMin);
    } catch (_) {}
  }

  function cancelNativeSessionEnd() {
    if (!isNativeAndroid() || typeof window.ColdStartBridge.cancelSessionEnd !== "function") return;
    try {
      window.ColdStartBridge.cancelSessionEnd();
    } catch (_) {}
  }

  /* -------------------- Sound & Visual / OS Notifications -------------------- */
  function playPomodoroChime(finishedPhase) {
    if (hooks.isSoundEnabled && !hooks.isSoundEnabled()) return;
    try {
      const ctx =
        typeof window.__coldstartGetAudioCtx === "function"
          ? window.__coldstartGetAudioCtx()
          : (() => {
              const AudioCtx = window.AudioContext || window.webkitAudioContext;
              return AudioCtx ? new AudioCtx() : null;
            })();
      if (!ctx) return;
      const notes =
        finishedPhase === "focus"
          ? [523.25, 659.25, 783.99, 1046.5]
          : [659.25, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.15, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    } catch (_) {}
  }

  function sendOsOrBrowserNotification(title, body, data = null) {
    // 1. Native Android Bridge notification
    if (isNativeAndroid() && typeof window.ColdStartBridge.showNotification === "function") {
      try {
        window.ColdStartBridge.showNotification(
          title,
          body,
          data?.task || "",
          Number(data?.durationMin) || 0
        );
      } catch (_) {}
      return;
    }

    // 2. Web PWA Service Worker notification (supports "Start Now" action button + deep-link)
    try {
      if (
        typeof Notification === "undefined" ||
        Notification.permission !== "granted" ||
        !location.protocol.startsWith("http")
      ) {
        return;
      }
      const options = {
        body,
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        tag: data?.tag || "coldstart-pomodoro",
        data: data || { openPomodoro: true }
      };
      if (data?.includeStartAction) {
        options.actions = [{ action: "start-now", title: "Start Now" }];
      }

      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then(reg => {
            if (reg && typeof reg.showNotification === "function") {
              return reg.showNotification(title, options);
            }
            new Notification(title, options);
          })
          .catch(() => {
            try { new Notification(title, options); } catch (_) {}
          });
      } else {
        new Notification(title, options);
      }
    } catch (_) {}
  }

  /* -------------------- Web Foreground Reminder Scheduler -------------------- */
  function readFiredMap() {
    try {
      const raw = localStorage.getItem(FIRED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function markReminderFired(fireKey) {
    try {
      const map = readFiredMap();
      const today = todayKey();
      // Keep only today's fired markers to avoid storage bloat
      const cleaned = {};
      for (const [k, v] of Object.entries(map)) {
        if (String(k).includes(today)) cleaned[k] = v;
      }
      cleaned[fireKey] = Date.now();
      localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(cleaned));
    } catch (_) {}
  }

  function checkWebReminders() {
    // Native Android handles scheduled reminders via AlarmManager + ReminderReceiver
    if (isNativeAndroid()) return;
    const reminders = hooks.getReminders ? hooks.getReminders() : [];
    if (!Array.isArray(reminders) || reminders.length === 0) return;

    const now = new Date();
    const dow = now.getDay(); // 0=Sun..6=Sat
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const today = todayKey();
    const fired = readFiredMap();

    for (const rem of reminders) {
      if (!rem.enabled || rem.deletedAt) continue;
      if (rem.time !== hhmm) continue;
      const days = Array.isArray(rem.days) && rem.days.length > 0 ? rem.days : [0, 1, 2, 3, 4, 5, 6];
      if (!days.includes(dow)) continue;

      const fireKey = `${rem.id}@${today}_${hhmm}`;
      if (fired[fireKey]) continue;

      markReminderFired(fireKey);
      const title = `Time to ${rem.task}!`;
      const body = `Stay consistent — tap to start your ${rem.durationMin}-minute Pomodoro session.`;
      playPomodoroChime("focus");
      hooks.showToast(`${title} (${rem.durationMin}m)`);
      sendOsOrBrowserNotification(title, body, {
        openPomodoro: true,
        task: rem.task,
        durationMin: rem.durationMin,
        reminderId: rem.id,
        includeStartAction: true,
        tag: `coldstart-rem-${rem.id}`
      });
    }
  }

  function startWebReminderWatcher() {
    if (webReminderTimer) clearInterval(webReminderTimer);
    if (isNativeAndroid()) return;
    webReminderTimer = setInterval(checkWebReminders, 15000);
  }

  /* -------------------- Deep-Link Handling (Android + Web PWA) -------------------- */
  function openFromNotification(payload) {
    if (!payload || typeof payload !== "object") return false;
    if (payload.openTodos) {
      if (typeof hooks.onOpenTodos === "function") {
        hooks.onOpenTodos(typeof payload.todoId === "string" ? payload.todoId : "");
      }
      return true;
    }
    const settings = getSettings();
    const task = typeof payload.task === "string" ? payload.task.trim() : "";
    const hasTask = task.length > 0;
    const durationMin =
      payload.durationMin !== undefined && payload.durationMin !== null && Number(payload.durationMin) > 0
        ? clampMinutes(payload.durationMin, settings.focusMin)
        : settings.focusMin;
    const autoStart = Boolean(payload.autoStart);

    if (hasTask) {
      stopTicker();
      cancelNativeSessionEnd();
      alertBanner = null;
      runtime.activeTask = task;
      runtime.taskDurationMin = durationMin;
      runtime.phase = "focus";
      runtime.totalMs = durationMin * 60 * 1000;
      runtime.remainingMs = runtime.totalMs;
      runtime.running = false;
      runtime.endAt = null;
      runtime.date = todayKey();
      saveRuntime();
    }

    if (typeof hooks.onOpenPomodoro === "function") {
      hooks.onOpenPomodoro();
    }

    if (hasTask && autoStart) {
      start();
      hooks.showToast(`Started ${task} (${durationMin}m) 🔥`);
    } else if (hasTask) {
      updateDocumentTitleAndPill();
      hooks.onViewUpdate();
      hooks.showToast(`Loaded "${task}" (${durationMin}m) — tap Start!`);
    }
    return true;
  }

  function checkNativeLaunch() {
    if (!window.ColdStartBridge || typeof window.ColdStartBridge.consumePendingLaunch !== "function") {
      return false;
    }
    try {
      const raw = window.ColdStartBridge.consumePendingLaunch();
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return openFromNotification(parsed);
    } catch (_) {
      return false;
    }
  }

  function checkUrlDeepLink() {
    if (typeof window === "undefined" || !window.location?.search) return false;
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab === "todos") {
        const todoId = params.get("todoId") || "";
        try {
          history.replaceState(null, "", window.location.pathname + window.location.hash);
        } catch (_) {}
        return openFromNotification({ openTodos: true, todoId });
      }
      const task = params.get("task");
      if (tab !== "pomodoro" && !task) return false;

      const durationMin = Number(params.get("duration") || params.get("durationMin") || 0);
      const autoStart = params.get("autostart") === "1" || params.get("autostart") === "true";
      const reminderId = params.get("reminderId") || "";

      try {
        history.replaceState(null, "", window.location.pathname + window.location.hash);
      } catch (_) {}

      return openFromNotification({
        openPomodoro: true,
        task: task || "",
        durationMin: durationMin > 0 ? durationMin : undefined,
        autoStart,
        reminderId
      });
    } catch (_) {
      return false;
    }
  }

  /* -------------------- Timestamp-Based Timer Engine -------------------- */
  function getRemainingMs() {
    if (runtime.running && typeof runtime.endAt === "number") {
      return Math.max(0, runtime.endAt - Date.now());
    }
    return Math.max(0, runtime.remainingMs);
  }

  function stopTicker() {
    if (ticker) {
      clearInterval(ticker);
      ticker = null;
    }
  }

  function startTicker() {
    stopTicker();
    ticker = setInterval(tick, 250);
  }

  function updateDocumentTitleAndPill() {
    const rem = getRemainingMs();
    const meta = PHASES[runtime.phase] || PHASES.focus;

    if (typeof document !== "undefined") {
      const titleTag = runtime.phase === "focus" && runtime.activeTask ? runtime.activeTask : meta.shortLabel;
      document.title = runtime.running
        ? `${formatMMSS(rem)} · ${titleTag} — ColdStarter`
        : "ColdStarter";

      const pill = document.getElementById("pomo-live-pill");
      if (pill) {
        if (runtime.running) {
          pill.textContent = formatMMSS(rem);
          pill.style.setProperty("--pomo-accent", meta.accent);
          pill.title = `${titleTag} running — tap to open Pomodoro`;
          pill.classList.remove("hidden");
        } else {
          pill.classList.add("hidden");
        }
      }
    }
  }

  function patchLiveDom() {
    updateDocumentTitleAndPill();
    const timeEl = document.getElementById("pomo-countdown");
    if (!timeEl) return;

    const rem = getRemainingMs();
    timeEl.textContent = formatMMSS(rem);

    const statusEl = document.getElementById("pomo-run-state");
    if (statusEl) {
      statusEl.textContent = runtime.running ? "Running" : rem < runtime.totalMs ? "Paused" : "Ready";
    }

    const fillEl = document.getElementById("pomo-ring-fill");
    if (fillEl) {
      const total = Math.max(1, runtime.totalMs);
      const progress = Math.max(0, Math.min(1, (total - rem) / total));
      const radius = Number(fillEl.getAttribute("r")) || 90;
      const circumference = 2 * Math.PI * radius;
      const offset = circumference * (1 - progress);
      fillEl.setAttribute("stroke-dasharray", circumference.toFixed(2));
      fillEl.setAttribute("stroke-dashoffset", offset.toFixed(2));
    }
  }

  function transitionToPhase(nextPhase, { autoStart = false, resetCycle = false } = {}) {
    const settings = getSettings();
    const dur = phaseDurationMs(nextPhase, settings);
    if (resetCycle) runtime.completedInCycle = 0;

    runtime.phase = nextPhase;
    runtime.totalMs = dur;
    runtime.remainingMs = dur;
    runtime.date = todayKey();

    if (autoStart) {
      runtime.running = true;
      runtime.endAt = Date.now() + dur;
      startTicker();
      scheduleNativeSessionEnd();
    } else {
      runtime.running = false;
      runtime.endAt = null;
      stopTicker();
      cancelNativeSessionEnd();
    }

    saveRuntime();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function completeCurrentPhase() {
    const settings = getSettings();
    const finishedPhase = runtime.phase;
    stopTicker();
    cancelNativeSessionEnd();
    runtime.running = false;
    runtime.endAt = null;
    runtime.remainingMs = 0;

    if (runtime.date !== todayKey()) {
      runtime.completedToday = 0;
      runtime.date = todayKey();
    }

    let nextPhase = "focus";
    let resetCycle = false;
    let autoStart = false;
    let title = "";
    let body = "";

    if (finishedPhase === "focus") {
      runtime.completedToday += 1;
      runtime.completedInCycle = Math.min(settings.longBreakEvery, runtime.completedInCycle + 1);
      const taskPrefix = runtime.activeTask || "Focus";
      if (runtime.completedInCycle >= settings.longBreakEvery) {
        nextPhase = "long_break";
        title = `${taskPrefix} session complete!`;
        body = `4 sessions done — take a ${settings.longBreakMin}-minute long break.`;
      } else {
        nextPhase = "short_break";
        title = `${taskPrefix} session complete!`;
        body = `Take a ${settings.shortBreakMin}-minute break.`;
      }
      autoStart = settings.autoStartBreaks;
    } else if (finishedPhase === "long_break") {
      nextPhase = "focus";
      resetCycle = true;
      autoStart = settings.autoStartFocus;
      title = "Long Break Finished";
      body = "Fresh cycle ready — start Session 1 of 4.";
    } else {
      nextPhase = "focus";
      autoStart = settings.autoStartFocus;
      const upcoming = Math.min(settings.longBreakEvery, runtime.completedInCycle + 1);
      title = "Short Break Finished";
      body = runtime.activeTask
        ? `Ready for ${runtime.activeTask} (Session ${upcoming} of ${settings.longBreakEvery}).`
        : `Ready for Focus Session ${upcoming} of ${settings.longBreakEvery}.`;
    }

    alertBanner = { title, body, phase: nextPhase };
    playPomodoroChime(finishedPhase);
    hooks.showToast(`${title} ${body}`);
    sendOsOrBrowserNotification(title, body, {
      openPomodoro: true,
      task: runtime.activeTask || "",
      durationMin: runtime.taskDurationMin || settings.focusMin,
      tag: "coldstart-pomo-complete"
    });

    transitionToPhase(nextPhase, { autoStart, resetCycle });
  }

  function tick() {
    if (!runtime.running) {
      stopTicker();
      return;
    }
    const rem = getRemainingMs();
    if (rem <= 0) {
      completeCurrentPhase();
      return;
    }
    runtime.remainingMs = rem;
    patchLiveDom();
  }

  /* -------------------- Public Controls -------------------- */
  function start() {
    const settings = getSettings();
    if (runtime.date !== todayKey()) {
      runtime.completedToday = 0;
      runtime.date = todayKey();
    }
    if (runtime.remainingMs <= 0) {
      const dur = phaseDurationMs(runtime.phase, settings);
      runtime.remainingMs = dur;
      runtime.totalMs = dur;
    }
    alertBanner = null;
    runtime.running = true;
    runtime.endAt = Date.now() + runtime.remainingMs;
    saveRuntime();
    startTicker();
    scheduleNativeSessionEnd();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function pause() {
    if (!runtime.running) return;
    runtime.remainingMs = getRemainingMs();
    runtime.endAt = null;
    runtime.running = false;
    stopTicker();
    cancelNativeSessionEnd();
    saveRuntime();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function toggleStartPause() {
    if (runtime.running) pause();
    else start();
  }

  function reset() {
    const dur = phaseDurationMs(runtime.phase);
    stopTicker();
    cancelNativeSessionEnd();
    alertBanner = null;
    runtime.running = false;
    runtime.endAt = null;
    runtime.remainingMs = dur;
    runtime.totalMs = dur;
    saveRuntime();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function skip() {
    const settings = getSettings();
    alertBanner = null;
    cancelNativeSessionEnd();
    if (runtime.phase === "focus") {
      const nextCount = Math.min(settings.longBreakEvery, runtime.completedInCycle + 1);
      runtime.completedInCycle = nextCount;
      const nextPhase = nextCount >= settings.longBreakEvery ? "long_break" : "short_break";
      transitionToPhase(nextPhase, { autoStart: false });
    } else if (runtime.phase === "long_break") {
      transitionToPhase("focus", { autoStart: false, resetCycle: true });
    } else {
      transitionToPhase("focus", { autoStart: false });
    }
  }

  function selectPhase(phaseId) {
    if (!PHASES[phaseId]) return;
    alertBanner = null;
    const resetCycle = phaseId === "focus" && runtime.phase === "long_break";
    transitionToPhase(phaseId, { autoStart: false, resetCycle });
  }

  function clearActiveTask() {
    runtime.activeTask = "";
    runtime.taskDurationMin = null;
    if (!runtime.running && runtime.phase === "focus") {
      const dur = phaseDurationMs("focus");
      runtime.totalMs = dur;
      runtime.remainingMs = dur;
    }
    saveRuntime();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function applySettings(nextRaw) {
    const next = normalizeSettings(nextRaw);
    hooks.savePomodoroSettings(next);

    if (!runtime.running) {
      const newDur = phaseDurationMs(runtime.phase, next);
      runtime.totalMs = newDur;
      runtime.remainingMs = newDur;
      saveRuntime();
    }
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
    hooks.showToast("Pomodoro settings saved ✓");
    return next;
  }

  /* -------------------- Add / Edit Reminder Modal -------------------- */
  function openReminderModal(reminderId = null) {
    const reminders = hooks.getReminders ? hooks.getReminders() : [];
    const existing = reminderId ? reminders.find(r => r.id === reminderId) : null;
    const settings = getSettings();
    const habits = hooks.getHabits ? hooks.getHabits() : [];

    const rem = existing || {
      id: null,
      task: "",
      durationMin: settings.focusMin,
      time: "20:00",
      days: [1, 2, 3, 4, 5],
      enabled: true
    };
    const selectedDays = new Set(Array.isArray(rem.days) ? rem.days : [1, 2, 3, 4, 5]);

    const habitNames = Array.from(
      new Set([
        ...habits.map(h => h.name).filter(Boolean),
        "Read",
        "Deep Work",
        "Coding"
      ])
    ).slice(0, 6);

    hooks.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${existing ? "Edit Reminder" : "New Focus Reminder"}</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <form id="pomo-reminder-form">
        <div class="field">
          <label for="rf-task">Task / Habit Name</label>
          <input id="rf-task" class="input" type="text" required maxlength="40" placeholder="e.g. Read, Deep Work, Coding" value="${esc(rem.task)}" />
          <div class="rem-quick-chips">
            ${habitNames.map(n => `<button type="button" class="rem-chip" data-pick-task="${esc(n)}">${esc(n)}</button>`).join("")}
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="rf-dur">Pomodoro (min)</label>
            <input id="rf-dur" class="input" type="number" min="1" max="120" required value="${rem.durationMin}" />
          </div>
          <div class="field">
            <label for="rf-time">Time</label>
            <input id="rf-time" class="input" type="time" required value="${esc(rem.time)}" />
          </div>
        </div>

        <div class="field">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <label style="margin:0">Repeat Days</label>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn-ghost btn-sm" id="rf-weekdays" style="height:26px;font-size:11px;padding:0 8px">Mon–Fri</button>
              <button type="button" class="btn-ghost btn-sm" id="rf-everyday" style="height:26px;font-size:11px;padding:0 8px">Every day</button>
            </div>
          </div>
          <div class="rem-days-picker">
            ${DAY_SHORT.map((lbl, idx) => `
              <button type="button" class="rem-day-pill ${selectedDays.has(idx) ? "active" : ""}" data-pick-day="${idx}" aria-label="${DAY_NAMES[idx]}">
                ${lbl}
              </button>
            `).join("")}
          </div>
        </div>

        <label class="pomo-toggle-row" style="margin-bottom:6px">
          <span>Reminder enabled</span>
          <input id="rf-enabled" type="checkbox" ${rem.enabled ? "checked" : ""} />
        </label>

        <div class="rem-preview-box" id="rf-preview"></div>

        <div class="modal-footer">
          ${existing ? `<button type="button" class="btn-danger" style="margin-right:auto" id="rf-delete-rem">Delete</button>` : ""}
          <button type="button" class="btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn-gold">Save Reminder</button>
        </div>
      </form>
    `);

    const sheet = document.querySelector(".modal-sheet");
    if (!sheet) return;
    const taskInp = sheet.querySelector("#rf-task");
    const durInp = sheet.querySelector("#rf-dur");
    const timeInp = sheet.querySelector("#rf-time");
    const enabledInp = sheet.querySelector("#rf-enabled");
    const previewEl = sheet.querySelector("#rf-preview");

    function updatePreview() {
      const t = taskInp.value.trim() || "Focus";
      const d = clampMinutes(durInp.value, settings.focusMin);
      previewEl.innerHTML = `
        <div class="rem-preview-title">🔔 Time to ${esc(t)}!</div>
        <div class="rem-preview-body">Stay consistent — tap to start your ${d}-minute Pomodoro session.</div>
      `;
    }

    function syncDayButtons() {
      sheet.querySelectorAll("[data-pick-day]").forEach(btn => {
        btn.classList.toggle("active", selectedDays.has(Number(btn.dataset.pickDay)));
      });
    }

    updatePreview();
    taskInp.addEventListener("input", updatePreview);
    durInp.addEventListener("input", updatePreview);

    sheet.querySelectorAll("[data-pick-task]").forEach(btn => {
      btn.addEventListener("click", () => {
        taskInp.value = btn.dataset.pickTask;
        updatePreview();
      });
    });

    sheet.querySelectorAll("[data-pick-day]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.pickDay);
        if (selectedDays.has(idx)) {
          if (selectedDays.size > 1) selectedDays.delete(idx);
        } else {
          selectedDays.add(idx);
        }
        syncDayButtons();
      });
    });

    sheet.querySelector("#rf-weekdays").addEventListener("click", () => {
      selectedDays.clear();
      [1, 2, 3, 4, 5].forEach(d => selectedDays.add(d));
      syncDayButtons();
    });

    sheet.querySelector("#rf-everyday").addEventListener("click", () => {
      selectedDays.clear();
      [0, 1, 2, 3, 4, 5, 6].forEach(d => selectedDays.add(d));
      syncDayButtons();
    });

    if (existing) {
      sheet.querySelector("#rf-delete-rem").addEventListener("click", () => {
        hooks.deleteReminder(existing.id);
        hooks.closeModal();
        hooks.onViewUpdate();
        hooks.showToast("Reminder deleted");
      });
    }

    sheet.querySelector("#pomo-reminder-form").addEventListener("submit", async e => {
      e.preventDefault();
      const task = taskInp.value.trim();
      if (!task) return;
      const durationMin = clampMinutes(durInp.value, settings.focusMin);
      const time = timeInp.value || "20:00";
      const days = Array.from(selectedDays).sort((a, b) => a - b);
      const enabled = enabledInp.checked;

      // Request notification permission cleanly when saving an enabled reminder
      if (enabled && getNotificationPermissionState() === "default") {
        await requestNotificationPermission();
      }

      hooks.saveReminder({
        id: existing ? existing.id : null,
        task,
        durationMin,
        time,
        days: days.length > 0 ? days : [0, 1, 2, 3, 4, 5, 6],
        enabled
      });
      hooks.closeModal();
      hooks.onViewUpdate();
      hooks.showToast(existing ? "Reminder updated ✓" : `Reminder set for ${formatTime12h(time)} ✓`);
    });
  }

  /* -------------------- View Renderer & Event Binding -------------------- */
  function renderRemindersSection() {
    const reminders = (hooks.getReminders ? hooks.getReminders() : [])
      .slice()
      .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
    const perm = getNotificationPermissionState();

    const permBanner =
      perm === "denied"
        ? `<div class="rem-perm-note">Notifications are blocked in device/browser settings. Enable them to receive background alerts.</div>`
        : perm === "default" && reminders.length > 0
          ? `<div class="rem-perm-note">
               <span>Enable notifications so reminders alert you on time.</span>
               <button type="button" class="btn-ghost btn-sm" id="pomo-req-perm" style="height:28px;font-size:11px">Allow</button>
             </div>`
          : "";

    const rel = getAndroidReliabilityStatus();
    const androidDelayBanner = rel.show
      ? `<div class="rem-perm-note" id="pomo-android-reliability" style="flex-direction:column;align-items:stretch;gap:7px">
           <span class="pomo-inline-label">${POMO_ICONS.bolt}<span>Prevent delayed alerts on Android</span></span>
           <div style="display:flex;gap:6px;flex-wrap:wrap">
             ${!rel.exactAlarms ? `<button type="button" class="btn-ghost btn-sm" id="pomo-open-exact-alarm" style="height:28px;font-size:11px;flex:1">Exact Alarms</button>` : ""}
             ${!rel.ignoringBattery ? `<button type="button" class="btn-ghost btn-sm" id="pomo-open-battery" style="height:28px;font-size:11px;flex:1">Unrestricted Battery</button>` : ""}
           </div>
         </div>`
      : "";

    const listHtml =
      reminders.length === 0
        ? `<div class="rem-empty">
             <p>Schedule task-specific focus reminders (e.g., <strong>Read · 15m</strong> at 8:00 PM). Tap any notification to launch directly into that Pomodoro session.</p>
           </div>`
        : reminders
            .map(rem => `
              <div class="rem-item ${rem.enabled ? "" : "is-disabled"}">
                <button type="button" class="rem-main" data-rem-load="${esc(rem.id)}" title="Load into Pomodoro timer">
                  <div class="rem-title-row">
                    <span class="rem-task-name">${esc(rem.task)}</span>
                    <span class="rem-dur-pill">${rem.durationMin}m</span>
                  </div>
                  <div class="rem-sub-row">
                    <span class="pomo-inline-label">${POMO_ICONS.clock}<span>${esc(formatTime12h(rem.time))}</span></span>
                    <span>·</span>
                    <span>${esc(formatDaysSummary(rem.days))}</span>
                  </div>
                </button>
                <div class="rem-actions">
                  <input type="checkbox" class="rem-switch" data-rem-toggle="${esc(rem.id)}" ${rem.enabled ? "checked" : ""} aria-label="Enable ${esc(rem.task)} reminder" />
                  <button type="button" class="icon-btn rem-icon-btn" data-rem-edit="${esc(rem.id)}" aria-label="Edit reminder">${POMO_ICONS.edit}</button>
                  <button type="button" class="icon-btn rem-icon-btn" data-rem-delete="${esc(rem.id)}" aria-label="Delete reminder">${POMO_ICONS.x}</button>
                </div>
              </div>
            `)
            .join("");

    return `
      <section class="card rem-card" aria-label="Consistency Reminders">
        <div class="section-head" style="margin:0 0 12px">
          <div>
            <h3 class="section-title">Consistency reminders</h3>
            <span class="section-meta">${isNativeAndroid() ? "Native phone alarms · works when closed" : "Task-linked Pomodoro alerts"}</span>
          </div>
          <button type="button" class="btn-gold btn-sm" id="pomo-add-reminder">${POMO_ICONS.plus}<span>Reminder</span></button>
        </div>
        ${permBanner}
        ${androidDelayBanner}
        ${listHtml}
      </section>
    `;
  }

  function renderView() {
    const settings = getSettings();
    const meta = PHASES[runtime.phase] || PHASES.focus;
    const rem = getRemainingMs();
    const total = Math.max(1, runtime.totalMs);
    const progress = Math.max(0, Math.min(1, (total - rem) / total));

    const size = 204;
    const stroke = 10;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - progress);

    const cycleEvery = settings.longBreakEvery;
    const currentSessionDisplay =
      runtime.phase === "focus"
        ? Math.min(cycleEvery, runtime.completedInCycle + 1)
        : Math.max(1, Math.min(cycleEvery, runtime.completedInCycle));

    const sessionLabel =
      runtime.phase === "focus"
        ? `Session ${currentSessionDisplay} of ${cycleEvery}`
        : runtime.phase === "long_break"
          ? `Long Break · ${cycleEvery} of ${cycleEvery} Complete`
          : `Break after Session ${currentSessionDisplay} of ${cycleEvery}`;

    const dotsHtml = Array.from({ length: cycleEvery }, (_, idx) => {
      const filled = idx < runtime.completedInCycle;
      const active = runtime.phase === "focus" && idx === runtime.completedInCycle;
      return `<span class="pomo-dot ${filled ? "filled" : ""} ${active ? "current" : ""}" aria-hidden="true"></span>`;
    }).join("");

    const activeFocusMin =
      runtime.activeTask && runtime.taskDurationMin ? runtime.taskDurationMin : settings.focusMin;
    const notifPerm = getNotificationPermissionState();
    const stateText = runtime.running ? "Running" : rem < total ? "Paused" : "Ready";

    return `
      <section class="card pomo-card" style="--pomo-accent:${meta.accent}">
        <div class="pomo-mode-row" role="tablist" aria-label="Pomodoro mode">
          <button type="button" class="pomo-mode-btn ${runtime.phase === "focus" ? "active" : ""}" data-pomo-phase="focus">
            Focus (${activeFocusMin}m)
          </button>
          <button type="button" class="pomo-mode-btn ${runtime.phase === "short_break" ? "active" : ""}" data-pomo-phase="short_break">
            Short (${settings.shortBreakMin}m)
          </button>
          <button type="button" class="pomo-mode-btn ${runtime.phase === "long_break" ? "active" : ""}" data-pomo-phase="long_break">
            Long (${settings.longBreakMin}m)
          </button>
        </div>

        ${runtime.activeTask ? `
          <div class="pomo-task-pill" id="pomo-active-task">
            <span class="pomo-inline-label">${POMO_ICONS.target}<strong>${esc(runtime.activeTask)}</strong><span>· ${activeFocusMin}m</span></span>
            <button type="button" class="pomo-task-clear" id="pomo-clear-task" aria-label="Clear active task">${POMO_ICONS.x}</button>
          </div>
        ` : ""}

        ${alertBanner ? `
          <div class="pomo-alert-banner" role="alert">
            <div>
              <div class="pomo-alert-title">${esc(alertBanner.title)}</div>
              <div class="pomo-alert-body">${esc(alertBanner.body)}</div>
            </div>
            <button type="button" class="icon-btn icon-btn--sm" id="pomo-dismiss-alert" aria-label="Dismiss alert">${POMO_ICONS.x}</button>
          </div>
        ` : ""}

        <div class="pomo-phase-header">
          <span class="pomo-phase-badge">${esc(meta.label)}</span>
          <span class="pomo-session-text">${esc(sessionLabel)}</span>
        </div>

        <div class="pomo-ring-wrap">
          <svg class="ring-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
            <g transform="rotate(-90 ${size / 2} ${size / 2})">
              <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"></circle>
              <circle id="pomo-ring-fill" class="ring-fill pomo-ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"
                stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
            </g>
          </svg>
          <div class="ring-value">
            <span id="pomo-countdown" class="pomo-time">${formatMMSS(rem)}</span>
            <span id="pomo-run-state" class="ring-label">${stateText}</span>
          </div>
        </div>

        <div class="pomo-dots-row" aria-label="${esc(sessionLabel)}">
          <div class="pomo-dots">${dotsHtml}</div>
          <span class="pomo-today-count">${runtime.completedToday} completed today</span>
        </div>

        <div class="pomo-controls">
          <button type="button" class="btn-ghost" id="pomo-reset" aria-label="Reset timer">${POMO_ICONS.reset}<span>Reset</span></button>
          <button type="button" class="btn-gold pomo-primary-btn" id="pomo-toggle">
            ${runtime.running ? `${POMO_ICONS.pause}<span>Pause</span>` : (rem < total ? `${POMO_ICONS.play}<span>Resume</span>` : `${POMO_ICONS.play}<span>Start</span>`)}
          </button>
          <button type="button" class="btn-ghost" id="pomo-skip" aria-label="Skip to next phase"><span>Skip</span>${POMO_ICONS.skip}</button>
        </div>
      </section>

      ${renderRemindersSection()}

      <details class="card pomo-settings-card" id="pomo-settings-details" ${settingsOpen ? "open" : ""}>
        <summary class="pomo-settings-summary">
          <span class="pomo-inline-label">${POMO_ICONS.settings}<span>Timer settings</span></span>
          <span class="section-meta mono-meta">${settings.focusMin} / ${settings.shortBreakMin} / ${settings.longBreakMin} min</span>
        </summary>
        <form id="pomo-settings-form" class="pomo-settings-body">
          <div class="pomo-duration-grid">
            <div class="field" style="margin-bottom:0">
              <label for="ps-focus">Focus (min)</label>
              <input id="ps-focus" class="input" type="number" min="1" max="120" required value="${settings.focusMin}" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label for="ps-short">Short Break</label>
              <input id="ps-short" class="input" type="number" min="1" max="120" required value="${settings.shortBreakMin}" />
            </div>
            <div class="field" style="margin-bottom:0">
              <label for="ps-long">Long Break</label>
              <input id="ps-long" class="input" type="number" min="1" max="120" required value="${settings.longBreakMin}" />
            </div>
          </div>

          <label class="pomo-toggle-row">
            <span>Auto-start breaks</span>
            <input id="ps-auto-breaks" type="checkbox" ${settings.autoStartBreaks ? "checked" : ""} />
          </label>
          <label class="pomo-toggle-row">
            <span>Auto-start next focus session</span>
            <input id="ps-auto-focus" type="checkbox" ${settings.autoStartFocus ? "checked" : ""} />
          </label>

          <div class="pomo-settings-actions">
            ${notifPerm === "default" ? `
              <button type="button" class="btn-ghost btn-sm" id="pomo-enable-notif">${POMO_ICONS.bell}<span>Enable alerts</span></button>
            ` : notifPerm === "granted" ? `
              <span class="section-meta pomo-inline-label" style="color:var(--accent-habits)">${POMO_ICONS.bell}<span>Alerts enabled</span></span>
            ` : `
              <span class="section-meta">Long break every 4 focus sessions</span>
            `}
            <button type="submit" class="btn-gold btn-sm">Save settings</button>
          </div>
        </form>
      </details>
    `;
  }

  function bindEvents(root) {
    if (!root) return;

    root.querySelectorAll("[data-pomo-phase]").forEach(btn => {
      btn.addEventListener("click", () => selectPhase(btn.dataset.pomoPhase));
    });

    const toggleBtn = root.querySelector("#pomo-toggle");
    if (toggleBtn) toggleBtn.addEventListener("click", toggleStartPause);

    const resetBtn = root.querySelector("#pomo-reset");
    if (resetBtn) resetBtn.addEventListener("click", reset);

    const skipBtn = root.querySelector("#pomo-skip");
    if (skipBtn) skipBtn.addEventListener("click", skip);

    const clearTaskBtn = root.querySelector("#pomo-clear-task");
    if (clearTaskBtn) clearTaskBtn.addEventListener("click", clearActiveTask);

    const dismissBtn = root.querySelector("#pomo-dismiss-alert");
    if (dismissBtn) {
      dismissBtn.addEventListener("click", () => {
        alertBanner = null;
        hooks.onViewUpdate();
      });
    }

    // Consistency Reminders bindings
    const addRemBtn = root.querySelector("#pomo-add-reminder");
    if (addRemBtn) addRemBtn.addEventListener("click", () => openReminderModal(null));

    const reqPermBtn = root.querySelector("#pomo-req-perm");
    if (reqPermBtn) reqPermBtn.addEventListener("click", requestNotificationPermission);

    const exactAlarmBtn = root.querySelector("#pomo-open-exact-alarm");
    if (exactAlarmBtn) {
      exactAlarmBtn.addEventListener("click", () => {
        try {
          if (window.ColdStartBridge && typeof window.ColdStartBridge.openExactAlarmSettings === "function") {
            window.ColdStartBridge.openExactAlarmSettings();
          }
        } catch (_) {}
      });
    }

    const batteryBtn = root.querySelector("#pomo-open-battery");
    if (batteryBtn) {
      batteryBtn.addEventListener("click", () => {
        try {
          if (window.ColdStartBridge && typeof window.ColdStartBridge.openBatterySettings === "function") {
            window.ColdStartBridge.openBatterySettings();
          }
        } catch (_) {}
      });
    }

    root.querySelectorAll("[data-rem-load]").forEach(btn => {
      btn.addEventListener("click", () => {
        const reminders = hooks.getReminders ? hooks.getReminders() : [];
        const rem = reminders.find(r => r.id === btn.dataset.remLoad);
        if (rem) {
          openFromNotification({ task: rem.task, durationMin: rem.durationMin, autoStart: false, reminderId: rem.id });
        }
      });
    });

    root.querySelectorAll("[data-rem-toggle]").forEach(chk => {
      chk.addEventListener("change", async () => {
        const updated = hooks.toggleReminder(chk.dataset.remToggle);
        if (updated?.enabled && getNotificationPermissionState() === "default") {
          await requestNotificationPermission();
        }
        hooks.onViewUpdate();
        hooks.showToast(updated?.enabled ? "Reminder enabled ✓" : "Reminder paused");
      });
    });

    root.querySelectorAll("[data-rem-edit]").forEach(btn => {
      btn.addEventListener("click", () => openReminderModal(btn.dataset.remEdit));
    });

    root.querySelectorAll("[data-rem-delete]").forEach(btn => {
      btn.addEventListener("click", () => {
        hooks.deleteReminder(btn.dataset.remDelete);
        hooks.onViewUpdate();
        hooks.showToast("Reminder deleted");
      });
    });

    // Collapsible Timer Settings bindings
    const detailsEl = root.querySelector("#pomo-settings-details");
    if (detailsEl) {
      detailsEl.addEventListener("toggle", () => {
        settingsOpen = detailsEl.open;
      });
    }

    const form = root.querySelector("#pomo-settings-form");
    if (form) {
      form.addEventListener("submit", e => {
        e.preventDefault();
        applySettings({
          focusMin: form.querySelector("#ps-focus").value,
          shortBreakMin: form.querySelector("#ps-short").value,
          longBreakMin: form.querySelector("#ps-long").value,
          autoStartBreaks: form.querySelector("#ps-auto-breaks").checked,
          autoStartFocus: form.querySelector("#ps-auto-focus").checked
        });
      });
    }

    const notifBtn = root.querySelector("#pomo-enable-notif");
    if (notifBtn) {
      notifBtn.addEventListener("click", requestNotificationPermission);
    }
  }

  function configure(nextHooks) {
    hooks = { ...hooks, ...(nextHooks || {}) };
    loadRuntime();
    updateDocumentTitleAndPill();
    startWebReminderWatcher();

    const pill = document.getElementById("pomo-live-pill");
    if (pill && !pill.dataset.bound) {
      pill.dataset.bound = "1";
      pill.addEventListener("click", () => {
        if (typeof hooks.onOpenPomodoro === "function") hooks.onOpenPomodoro();
      });
    }

    // Listen for Service Worker notificationclick deep-link messages on web
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator && !window.__coldstartSwMsgBound) {
      window.__coldstartSwMsgBound = true;
      navigator.serviceWorker.addEventListener("message", event => {
        if (event.data && event.data.type === "POMODORO_DEEP_LINK") {
          openFromNotification(event.data);
        } else if (event.data && event.data.type === "TODO_DEEP_LINK") {
          openFromNotification(event.data);
        }
      });
    }

    // Check cold-launch deep-links from Android notification OR Web notification URL
    if (!checkNativeLaunch()) {
      checkUrlDeepLink();
    }
  }

  /* -------------------- Background Reconcile on Wake / Tab Focus -------------------- */
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        if (runtime.running) tick();
        checkWebReminders();
      }
    });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("focus", () => {
      if (runtime.running) tick();
    });
  }

  window.ColdStartPomodoro = {
    DEFAULT_SETTINGS,
    normalizeSettings,
    configure,
    renderView,
    bindEvents,
    start,
    pause,
    toggleStartPause,
    reset,
    skip,
    selectPhase,
    clearActiveTask,
    applySettings,
    openReminderModal,
    openFromNotification,
    checkNativeLaunch,
    getState: () => ({ ...runtime, remainingMs: getRemainingMs(), settings: getSettings() }),
    _reconcile: tick
  };
})();
