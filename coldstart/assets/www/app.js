(() => {
  "use strict";

  const STORAGE_KEY = "coldstart_v1";
  const SCHEMA_VERSION = 2;
  const COLORS = ["#f5b942", "#ff7043", "#4ade80", "#38bdf8", "#a78bfa", "#f472b6", "#fbbf24"];
  const EMOJIS = ["🔥", "💧", "📚", "🏃", "🧘", "💪", "🎯", "✍️", "☀️", "🌙", "🧠", "⚡"];
  const MOODS = [
    { id: "energized", emoji: "⚡", label: "Energized" },
    { id: "calm", emoji: "🌿", label: "Calm" },
    { id: "focused", emoji: "🎯", label: "Focused" },
    { id: "tired", emoji: "🌙", label: "Tired" },
    { id: "stressed", emoji: "🌊", label: "Heavy" }
  ];

  /* -------------------- Date Helpers (Local Time) -------------------- */
  function dateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }

  function shiftDateKey(key, deltaDays) {
    const dt = parseDateKey(key);
    dt.setDate(dt.getDate() + deltaDays);
    return dateKey(dt);
  }

  function lastNDays(n, endKey = dateKey()) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      out.push(shiftDateKey(endKey, -i));
    }
    return out;
  }

  function shortDay(key) {
    return parseDateKey(key).toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
  }

  function formatPrettyDate(key) {
    const dt = parseDateKey(key);
    const today = dateKey();
    const yesterday = shiftDateKey(today, -1);
    const base = dt.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    if (key === today) return `Today · ${base}`;
    if (key === yesterday) return `Yesterday · ${base}`;
    return base;
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* -------------------- Smart Task Parser & Reminder Helpers -------------------- */
  function computeTodoNotificationId(taskId) {
    if (window.ColdStartTaskParser && typeof window.ColdStartTaskParser.computeNotificationId === "function") {
      return window.ColdStartTaskParser.computeNotificationId(taskId);
    }
    const str = String(taskId || "");
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return 200000 + ((hash >>> 0) % 1999800000);
  }

  function parseSmartTaskSafe(rawText, now = new Date()) {
    if (window.ColdStartTaskParser && typeof window.ColdStartTaskParser.parseSmartTask === "function") {
      return window.ColdStartTaskParser.parseSmartTask(rawText, now);
    }
    const trimmed = String(rawText || "").trim();
    return {
      rawInput: String(rawText || ""),
      cleanTitle: trimmed,
      dueDate: null,
      hasExplicitTime: false,
      tags: [],
      priority: false,
      tokens: []
    };
  }

  function formatTodoSchedule(dateObj, hasExplicitTime, now = new Date()) {
    if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return "";
    if (window.ColdStartTaskParser && typeof window.ColdStartTaskParser.formatScheduledDateTime === "function") {
      return window.ColdStartTaskParser.formatScheduledDateTime(dateObj, Boolean(hasExplicitTime), now);
    }
    const base = formatPrettyDate(dateKey(dateObj));
    if (!hasExplicitTime) return base;
    return `${base} · ${dateObj.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  }

  function renderHighlightedInputHtml(rawText, tokens) {
    const text = String(rawText || "");
    if (!text) return "";
    if (!Array.isArray(tokens) || tokens.length === 0) {
      return esc(text);
    }
    let out = "";
    let cursor = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok || tok.start < cursor || tok.end <= tok.start || tok.end > text.length) continue;
      if (tok.start > cursor) {
        out += esc(text.slice(cursor, tok.start));
      }
      const cls = tok.type === "priority"
        ? "smart-tok smart-tok--priority"
        : tok.type === "tag"
          ? "smart-tok smart-tok--tag"
          : "smart-tok";
      out += `<mark class="${cls}">${esc(text.slice(tok.start, tok.end))}</mark>`;
      cursor = tok.end;
    }
    if (cursor < text.length) {
      out += esc(text.slice(cursor));
    }
    return out;
  }

  /* -------------------- Sound Chime (Offline Web Audio + iOS Unlock) -------------------- */
  function getSharedAudioCtx() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!window.__coldstartAudioCtx || window.__coldstartAudioCtx.state === "closed") {
        window.__coldstartAudioCtx = new AudioCtx();
      }
      if (window.__coldstartAudioCtx.state === "suspended") {
        window.__coldstartAudioCtx.resume().catch(() => {});
      }
      return window.__coldstartAudioCtx;
    } catch (_) {
      return null;
    }
  }

  window.__coldstartGetAudioCtx = getSharedAudioCtx;

  function unlockAudioOnFirstGesture() {
    const unlock = () => {
      const ctx = getSharedAudioCtx();
      if (ctx) {
        try {
          const buf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start(0);
        } catch (_) {}
      }
      window.removeEventListener("touchstart", unlock, true);
      window.removeEventListener("pointerdown", unlock, true);
    };
    window.addEventListener("touchstart", unlock, { capture: true, passive: true });
    window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  }
  unlockAudioOnFirstGesture();

  function isIosDevice() {
    const ua = navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function isStandalonePwa() {
    return Boolean(window.navigator.standalone || window.matchMedia?.("(display-mode: standalone)")?.matches);
  }

  function playChime(type = "step") {
    if (!state.settings.soundEnabled) return;
    try {
      const ctx = getSharedAudioCtx();
      if (!ctx) return;
      const notes = type === "finish" ? [523.25, 659.25, 783.99] : [587.33, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.13;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    } catch (_) {}
  }

  /* -------------------- Default State, Schema v2 Migration & Merge Engine -------------------- */
  function toEpochMs(value, fallback) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
  }

  function sanitizeHexColor(val, fallback = "#f5b942") {
    const s = String(val ?? "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
  }

  function clampStr(val, maxLen, fallback = "") {
    const s = String(val ?? "");
    const trimmed = maxLen > 0 ? s.slice(0, maxLen) : s;
    return trimmed || fallback;
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function normalizeCheckins(checkins) {
    const out = {};
    if (!checkins || typeof checkins !== "object") return out;
    for (const [k, v] of Object.entries(checkins)) {
      const num = Number(v);
      if (Number.isFinite(num) && num > 0) out[k] = num;
    }
    return out;
  }

  function normalizeCompletions(completions) {
    const out = {};
    if (!completions || typeof completions !== "object") return out;
    for (const [k, v] of Object.entries(completions)) {
      if (v) out[k] = true;
    }
    return out;
  }

  function normalizePomodoroSettings(raw) {
    if (window.ColdStartPomodoro && typeof window.ColdStartPomodoro.normalizeSettings === "function") {
      return window.ColdStartPomodoro.normalizeSettings(raw);
    }
    const src = raw && typeof raw === "object" ? raw : {};
    const clamp = (v, fb) => {
      const n = Math.round(Number(v));
      return Number.isFinite(n) ? Math.max(1, Math.min(120, n)) : fb;
    };
    return {
      focusMin: clamp(src.focusMin, 25),
      shortBreakMin: clamp(src.shortBreakMin, 5),
      longBreakMin: clamp(src.longBreakMin, 15),
      longBreakEvery: 4,
      autoStartBreaks: Boolean(src.autoStartBreaks),
      autoStartFocus: Boolean(src.autoStartFocus)
    };
  }

  function migrateState(raw, fallbackTs = Date.now()) {
    const base = raw && typeof raw === "object" ? raw : {};
    const rawSettings = base.settings && typeof base.settings === "object" ? base.settings : {};

    const settings = {
      name: typeof rawSettings.name === "string" && rawSettings.name.trim() ? clampStr(rawSettings.name.trim(), 40, "Friend") : "Friend",
      soundEnabled: rawSettings.soundEnabled !== undefined ? Boolean(rawSettings.soundEnabled) : true,
      pomodoro: normalizePomodoroSettings(rawSettings.pomodoro),
      onboardingDone: rawSettings.onboardingDone !== undefined ? Boolean(rawSettings.onboardingDone) : true,
      quickStartDismissed: Boolean(rawSettings.quickStartDismissed),
      updatedAt: toEpochMs(rawSettings.updatedAt, fallbackTs)
    };

    const habits = Array.isArray(base.habits)
      ? base.habits
          .filter(h => h && typeof h === "object" && h.id)
          .map(h => {
            const deletedAt = typeof h.deletedAt === "number" && Number.isFinite(h.deletedAt) ? h.deletedAt : null;
            const isMeasurable = h.type === "measurable";
            return {
              id: clampStr(h.id, 64),
              name: clampStr(h.name || "Habit", 80, "Habit"),
              emoji: clampStr(h.emoji || "🔥", 16, "🔥"),
              color: sanitizeHexColor(h.color, "#f5b942"),
              type: isMeasurable ? "measurable" : "yes_no",
              target: isMeasurable ? Math.max(1, Number(h.target) || 1) : 1,
              unit: isMeasurable ? clampStr(h.unit || "", 24) : "",
              checkins: normalizeCheckins(h.checkins),
              updatedAt: toEpochMs(h.updatedAt, deletedAt ?? fallbackTs),
              deletedAt
            };
          })
      : [];

    const todos = Array.isArray(base.todos)
      ? base.todos
          .filter(t => t && typeof t === "object" && t.id)
          .map(t => {
            const id = clampStr(t.id, 64);
            const createdAt = toEpochMs(t.createdAt, fallbackTs);
            const completedAt = typeof t.completedAt === "number" && Number.isFinite(t.completedAt) ? t.completedAt : null;
            const deletedAt = typeof t.deletedAt === "number" && Number.isFinite(t.deletedAt) ? t.deletedAt : null;
            const derivedTs = deletedAt ?? completedAt ?? createdAt;
            const dueDateMs = typeof t.dueDate === "string" && t.dueDate ? Date.parse(t.dueDate) : NaN;
            const dueDate = Number.isFinite(dueDateMs) ? new Date(dueDateMs).toISOString() : null;
            const hasReminder = Boolean(t.hasReminder && dueDate);
            const notificationId =
              Number.isInteger(t.notificationId) && t.notificationId > 0
                ? t.notificationId
                : hasReminder
                  ? computeTodoNotificationId(id)
                  : null;
            const tags = Array.isArray(t.tags)
              ? Array.from(
                  new Set(
                    t.tags
                      .map(tag => clampStr(String(tag || "").trim().toLowerCase(), 32))
                      .filter(Boolean)
                  )
                ).slice(0, 12)
              : [];
            let due = clampStr(t.due || "", 32);
            if (!due && dueDate) {
              due = dateKey(new Date(dueDateMs));
            }
            return {
              id,
              text: clampStr(t.text || "", 500),
              completed: Boolean(t.completed),
              completedAt,
              starred: Boolean(t.starred),
              due,
              dueDate,
              hasReminder,
              notificationId,
              tags,
              createdAt,
              updatedAt: toEpochMs(t.updatedAt, derivedTs),
              deletedAt
            };
          })
      : [];

    const routines = Array.isArray(base.routines)
      ? base.routines
          .filter(r => r && typeof r === "object" && r.id)
          .map(r => {
            const deletedAt = typeof r.deletedAt === "number" && Number.isFinite(r.deletedAt) ? r.deletedAt : null;
            const steps = Array.isArray(r.steps)
              ? r.steps.map((s, idx) => ({
                  id: clampStr(s?.id || `st_${idx + 1}`, 64),
                  title: clampStr(s?.title || "Step", 80, "Step"),
                  seconds: Math.max(0, Number(s?.seconds) || 0)
                }))
              : [];
            return {
              id: clampStr(r.id, 64),
              name: clampStr(r.name || "Routine", 80, "Routine"),
              emoji: clampStr(r.emoji || "⏱️", 16, "⏱️"),
              color: sanitizeHexColor(r.color, "#f5b942"),
              steps,
              completions: normalizeCompletions(r.completions),
              updatedAt: toEpochMs(r.updatedAt, deletedAt ?? fallbackTs),
              deletedAt
            };
          })
      : [];

    const reminders = Array.isArray(base.reminders)
      ? base.reminders
          .filter(rem => rem && typeof rem === "object" && rem.id)
          .map(rem => {
            const deletedAt = typeof rem.deletedAt === "number" && Number.isFinite(rem.deletedAt) ? rem.deletedAt : null;
            const durNum = Math.round(Number(rem.durationMin));
            const durationMin = Number.isFinite(durNum) ? Math.max(1, Math.min(120, durNum)) : 25;
            const timeStr = typeof rem.time === "string" && /^([01]?\d|2[0-3]):([0-5]\d)$/.test(rem.time.trim())
              ? rem.time.trim().split(":").map(p => p.padStart(2, "0")).join(":")
              : "09:00";
            const rawDays = Array.isArray(rem.days)
              ? Array.from(new Set(rem.days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))).sort((a, b) => a - b)
              : [];
            return {
              id: clampStr(rem.id, 64),
              task: clampStr(String(rem.task || "Focus").trim(), 80, "Focus") || "Focus",
              durationMin,
              time: timeStr,
              days: rawDays.length > 0 ? rawDays : [0, 1, 2, 3, 4, 5, 6],
              enabled: rem.enabled !== undefined ? Boolean(rem.enabled) : true,
              updatedAt: toEpochMs(rem.updatedAt, deletedAt ?? fallbackTs),
              deletedAt
            };
          })
      : [];

    const journal = {};
    if (base.journal && typeof base.journal === "object") {
      for (const [day, entry] of Object.entries(base.journal)) {
        if (!entry || typeof entry !== "object") continue;
        journal[clampStr(day, 32)] = {
          mood: clampStr(entry.mood || "", 32),
          win: clampStr(entry.win || "", 10000),
          grateful: clampStr(entry.grateful || "", 10000),
          focus: clampStr(entry.focus || "", 10000),
          note: clampStr(entry.note || "", 10000),
          updatedAt: toEpochMs(entry.updatedAt, fallbackTs)
        };
      }
    }

    return {
      version: SCHEMA_VERSION,
      settings,
      habits,
      todos,
      routines,
      reminders,
      journal
    };
  }

  function mergeCheckins(localMap, remoteMap) {
    const merged = {};
    const keys = new Set([
      ...Object.keys(localMap || {}),
      ...Object.keys(remoteMap || {})
    ]);
    for (const key of Array.from(keys).sort()) {
      const val = Math.max(Number(localMap?.[key]) || 0, Number(remoteMap?.[key]) || 0);
      if (val > 0) merged[key] = val;
    }
    return merged;
  }

  function mergeCompletions(localMap, remoteMap) {
    const merged = {};
    const keys = new Set([
      ...Object.keys(localMap || {}),
      ...Object.keys(remoteMap || {})
    ]);
    for (const key of Array.from(keys).sort()) {
      if (localMap?.[key] || remoteMap?.[key]) {
        merged[key] = true;
      }
    }
    return merged;
  }

  function pickNewer(localObj, remoteObj) {
    const lTs = toEpochMs(localObj?.updatedAt, 0);
    const rTs = toEpochMs(remoteObj?.updatedAt, 0);
    if (rTs > lTs) return remoteObj;
    if (lTs > rTs) return localObj;
    if (remoteObj?.deletedAt && !localObj?.deletedAt) return remoteObj;
    return localObj;
  }

  function mergeById(localList, remoteList, combineFn) {
    const localMap = new Map();
    const remoteMap = new Map();
    const orderedIds = [];
    const seen = new Set();

    for (const item of localList) {
      localMap.set(item.id, item);
      if (!seen.has(item.id)) {
        seen.add(item.id);
        orderedIds.push(item.id);
      }
    }
    for (const item of remoteList) {
      remoteMap.set(item.id, item);
      if (!seen.has(item.id)) {
        seen.add(item.id);
        orderedIds.push(item.id);
      }
    }

    return orderedIds.map(id => {
      const l = localMap.get(id);
      const r = remoteMap.get(id);
      if (l && r) return combineFn(l, r);
      return cloneData(l || r);
    });
  }

  function mergeStates(localRaw, remoteRaw) {
    const local = migrateState(localRaw, 0);
    const remote = migrateState(remoteRaw, 0);

    const settings = cloneData(pickNewer(local.settings, remote.settings));

    const todos = mergeById(local.todos, remote.todos, (l, r) =>
      cloneData(pickNewer(l, r))
    );

    const habits = mergeById(local.habits, remote.habits, (l, r) => {
      const winner = cloneData(pickNewer(l, r));
      winner.checkins = mergeCheckins(l.checkins, r.checkins);
      winner.updatedAt = Math.max(toEpochMs(l.updatedAt, 0), toEpochMs(r.updatedAt, 0));
      return winner;
    });

    const routines = mergeById(local.routines, remote.routines, (l, r) => {
      const winner = cloneData(pickNewer(l, r));
      winner.completions = mergeCompletions(l.completions, r.completions);
      winner.updatedAt = Math.max(toEpochMs(l.updatedAt, 0), toEpochMs(r.updatedAt, 0));
      return winner;
    });

    const reminders = mergeById(local.reminders, remote.reminders, (l, r) =>
      cloneData(pickNewer(l, r))
    );

    const journal = {};
    const journalKeys = new Set([
      ...Object.keys(local.journal),
      ...Object.keys(remote.journal)
    ]);
    for (const day of Array.from(journalKeys).sort()) {
      const l = local.journal[day];
      const r = remote.journal[day];
      journal[day] = l && r ? cloneData(pickNewer(l, r)) : cloneData(l || r);
    }

    return {
      version: SCHEMA_VERSION,
      settings,
      habits,
      todos,
      routines,
      reminders,
      journal
    };
  }

  function createDefaultState() {
    const today = dateKey();
    const now = Date.now();
    return {
      version: SCHEMA_VERSION,
      settings: {
        name: "Friend",
        soundEnabled: true,
        pomodoro: normalizePomodoroSettings(null),
        onboardingDone: false,
        quickStartDismissed: false,
        updatedAt: now
      },
      habits: [
        {
          id: "hab_1",
          name: "Deep Work",
          emoji: "🎯",
          color: "#f5b942",
          type: "measurable",
          target: 45,
          unit: "min",
          checkins: {},
          updatedAt: now,
          deletedAt: null
        },
        {
          id: "hab_2",
          name: "Hydrate",
          emoji: "💧",
          color: "#38bdf8",
          type: "measurable",
          target: 8,
          unit: "cups",
          checkins: {},
          updatedAt: now,
          deletedAt: null
        },
        {
          id: "hab_3",
          name: "Move / Stretch",
          emoji: "🏃",
          color: "#4ade80",
          type: "yes_no",
          target: 1,
          unit: "",
          checkins: {},
          updatedAt: now,
          deletedAt: null
        }
      ],
      todos: [
        {
          id: "td_1",
          text: "Review top 3 priorities for today",
          completed: false,
          completedAt: null,
          starred: true,
          due: today,
          dueDate: null,
          hasReminder: false,
          notificationId: null,
          tags: [],
          createdAt: now,
          updatedAt: now,
          deletedAt: null
        },
        {
          id: "td_2",
          text: "Set up my personal habits & routines",
          completed: false,
          completedAt: null,
          starred: false,
          due: "",
          dueDate: null,
          hasReminder: false,
          notificationId: null,
          tags: [],
          createdAt: now - 1000,
          updatedAt: now - 1000,
          deletedAt: null
        }
      ],
      routines: [
        {
          id: "rtn_1",
          name: "Morning ColdStarter",
          emoji: "☀️",
          color: "#f5b942",
          steps: [
            { id: "st_1", title: "Drink a glass of water", seconds: 60 },
            { id: "st_2", title: "Light stretch & breathe", seconds: 180 },
            { id: "st_3", title: "Write today's top focus", seconds: 120 }
          ],
          completions: {},
          updatedAt: now,
          deletedAt: null
        }
      ],
      reminders: [],
      journal: {}
    };
  }

  let migratedOnLoad = false;

  function loadState() {
    let raw = "";
    try {
      if (window.ColdStartBridge && typeof window.ColdStartBridge.load === "function") {
        raw = window.ColdStartBridge.load() || "";
      }
    } catch (_) {}
    if (!raw) {
      try {
        raw = localStorage.getItem(STORAGE_KEY) || "";
      } catch (_) {}
    }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.habits)) {
          migratedOnLoad = parsed.version !== SCHEMA_VERSION;
          return migrateState(parsed, Date.now());
        }
      } catch (_) {}
    }
    return createDefaultState();
  }

  function isFullStateObject(obj) {
    return Boolean(
      obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      Array.isArray(obj.habits) &&
      obj.settings &&
      typeof obj.settings === "object"
    );
  }

  function ensureTaskNotificationPermission() {
    if (window.ColdStartNotifications && typeof window.ColdStartNotifications.ensurePermissions === "function") {
      return window.ColdStartNotifications.ensurePermissions();
    }
    return Promise.resolve("unsupported");
  }

  function cancelTodoNotification(task) {
    if (!task) return;
    if (window.ColdStartNotifications && typeof window.ColdStartNotifications.cancelTaskReminder === "function") {
      window.ColdStartNotifications.cancelTaskReminder(task.id, task.notificationId);
    }
  }

  function syncTaskReminders() {
    if (window.ColdStartNotifications && typeof window.ColdStartNotifications.syncAllTaskReminders === "function") {
      window.ColdStartNotifications.syncAllTaskReminders(state.todos || []);
    }
  }

  function markTaskDoneFromNotification(taskId) {
    const t = (state.todos || []).find(x => x.id === taskId && !x.deletedAt);
    if (!t) return null;
    const now = Date.now();
    t.completed = true;
    t.completedAt = now;
    t.updatedAt = now;
    cancelTodoNotification(t);
    saveState();
    if (!renderTodosList()) handleSyncedStateMerge();
    return t;
  }

  function snoozeTaskFromNotification(taskId, snoozedDate) {
    const t = (state.todos || []).find(x => x.id === taskId && !x.deletedAt);
    if (!t || !(snoozedDate instanceof Date) || Number.isNaN(snoozedDate.getTime())) return null;
    const patch = window.ColdStartNotifications && typeof window.ColdStartNotifications.buildSnoozedTaskPatch === "function"
      ? window.ColdStartNotifications.buildSnoozedTaskPatch(t.id, snoozedDate)
      : {
          due: dateKey(snoozedDate),
          dueDate: snoozedDate.toISOString(),
          hasReminder: true,
          completed: false,
          completedAt: null,
          notificationId: computeTodoNotificationId(t.id),
          updatedAt: Date.now()
        };
    Object.assign(t, patch);
    saveState();
    if (!renderTodosList()) handleSyncedStateMerge();
    return t;
  }

  function syncStateFromNativeStorage() {
    try {
      if (!window.ColdStartBridge || typeof window.ColdStartBridge.load !== "function") return;
      const raw = window.ColdStartBridge.load() || "";
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!isFullStateObject(parsed)) return;
      const prevJson = JSON.stringify(state);
      const merged = mergeStates(state, parsed);
      const nextJson = JSON.stringify(merged);
      if (nextJson === prevJson) return;
      state = merged;
      try { localStorage.setItem(STORAGE_KEY, nextJson); } catch (_) {}
      if (window.ColdStartCloud && typeof window.ColdStartCloud.queueSync === "function") {
        window.ColdStartCloud.queueSync();
      }
      handleSyncedStateMerge();
    } catch (_) {}
  }

  function syncNativeReminders() {
    try {
      if (window.ColdStartBridge && typeof window.ColdStartBridge.syncReminders === "function") {
        const list = (state.reminders || [])
          .filter(r => !r.deletedAt && r.enabled)
          .map(r => {
            const [hour, minute] = String(r.time || "09:00").split(":").map(Number);
            const daysMask = Array.isArray(r.days)
              ? r.days.reduce((mask, d) => mask | (1 << d), 0)
              : 127;
            return {
              id: r.id,
              task: r.task,
              durationMin: r.durationMin,
              hour: Number.isFinite(hour) ? hour : 9,
              minute: Number.isFinite(minute) ? minute : 0,
              daysMask: daysMask || 127
            };
          });
        window.ColdStartBridge.syncReminders(JSON.stringify(list));
      }
    } catch (_) {}
    syncTaskReminders();
  }

  function saveState(modifiedEntity = null, options = {}) {
    if (isFullStateObject(modifiedEntity)) {
      state = migrateState(modifiedEntity, Date.now());
    } else if (modifiedEntity) {
      const now = Date.now();
      if (Array.isArray(modifiedEntity)) {
        modifiedEntity.forEach(item => {
          if (item && typeof item === "object") item.updatedAt = now;
        });
      } else if (typeof modifiedEntity === "object") {
        modifiedEntity.updatedAt = now;
      }
    }
    state.version = SCHEMA_VERSION;
    const raw = JSON.stringify(state);
    try {
      if (window.ColdStartBridge && typeof window.ColdStartBridge.save === "function") {
        window.ColdStartBridge.save(raw);
      }
    } catch (_) {}
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch (_) {}
    syncNativeReminders();
    if (!options?.skipSyncQueue && window.ColdStartCloud && typeof window.ColdStartCloud.queueSync === "function") {
      window.ColdStartCloud.queueSync();
    }
  }

  let state = loadState();
  if (migratedOnLoad) {
    saveState(null, { skipSyncQueue: true });
  } else {
    syncNativeReminders();
  }

  function activeHabits() {
    return state.habits.filter(h => !h.deletedAt);
  }

  function activeTodos() {
    return state.todos.filter(t => !t.deletedAt);
  }

  function activeRoutines() {
    return state.routines.filter(r => !r.deletedAt);
  }

  function activeReminders() {
    return (state.reminders || []).filter(r => !r.deletedAt);
  }
  let currentTab = "today";
  let routinesSubTab = "pomodoro";
  let selectedJournalDate = dateKey();
  let selectedScoreDay = dateKey();
  let showCompletedTodos = false;
  const todoDraft = {
    text: "",
    due: "",
    starred: false,
    ignoreParsedSchedule: false,
    ignoredScheduleKey: ""
  };
  let pendingSyncRender = false;
  let toastTimer = null;

  // Routine Player State
  let player = null;

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2000);
  }

  /* -------------------- Analytics & Momentum Calculations -------------------- */
  function habitValueOn(habit, key) {
    return Number(habit.checkins?.[key] || 0);
  }

  function isHabitDoneOn(habit, key) {
    const val = habitValueOn(habit, key);
    return habit.type === "measurable" ? val >= (Number(habit.target) || 1) : val >= 1;
  }

  function habitStreak(habit) {
    const today = dateKey();
    let streak = 0;
    let cursor = isHabitDoneOn(habit, today) ? today : shiftDateKey(today, -1);
    while (isHabitDoneOn(habit, cursor)) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
      if (streak > 999) break;
    }
    return streak;
  }

  function routineStreak(routine) {
    const today = dateKey();
    let streak = 0;
    let cursor = routine.completions?.[today] ? today : shiftDateKey(today, -1);
    while (routine.completions?.[cursor]) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
      if (streak > 999) break;
    }
    return streak;
  }

  function hasJournalContent(entry) {
    if (!entry) return false;
    return Boolean(
      entry.mood ||
      (entry.win && entry.win.trim()) ||
      (entry.grateful && entry.grateful.trim()) ||
      (entry.focus && entry.focus.trim()) ||
      (entry.note && entry.note.trim())
    );
  }

  function journalStreak() {
    const today = dateKey();
    let streak = 0;
    let cursor = hasJournalContent(state.journal[today]) ? today : shiftDateKey(today, -1);
    while (hasJournalContent(state.journal[cursor])) {
      streak++;
      cursor = shiftDateKey(cursor, -1);
      if (streak > 999) break;
    }
    return streak;
  }

  function dayScore(key) {
    let weightedSum = 0;
    let totalWeight = 0;
    const habits = activeHabits();
    const routines = activeRoutines();

    // Habits (55%)
    if (habits.length > 0) {
      let sum = 0;
      for (const h of habits) {
        const target = h.type === "measurable" ? Math.max(1, Number(h.target) || 1) : 1;
        sum += Math.min(1, habitValueOn(h, key) / target);
      }
      weightedSum += (sum / habits.length) * 55;
      totalWeight += 55;
    }

    // Routines (25%)
    if (routines.length > 0) {
      const done = routines.filter(r => Boolean(r.completions?.[key])).length;
      weightedSum += (done / routines.length) * 25;
      totalWeight += 25;
    }

    // Daily Journal (20%)
    weightedSum += (hasJournalContent(state.journal[key]) ? 1 : 0) * 20;
    totalWeight += 20;

    return totalWeight === 0 ? 0 : Math.round((weightedSum / totalWeight) * 100);
  }

  function momentumSummary() {
    const today = dateKey();
    const days7 = lastNDays(7, today);
    const scores7 = days7.map(k => ({ key: k, score: dayScore(k) }));
    const todayScore = scores7[scores7.length - 1].score;
    const avg7 = Math.round(scores7.reduce((a, b) => a + b.score, 0) / scores7.length);
    // Momentum blends today's action (45%) with 7-day consistency (55%)
    const momentum = Math.round(todayScore * 0.45 + avg7 * 0.55);
    const bestStreak = Math.max(0, ...activeHabits().map(habitStreak), ...activeRoutines().map(routineStreak));
    return { momentum, todayScore, avg7, scores7, bestStreak, jStreak: journalStreak() };
  }

  function greetingText() {
    const hr = new Date().getHours();
    const part = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const name = (state.settings.name || "").trim();
    return name ? `${part}, ${name}` : part;
  }

  const UI_ICONS = {
    plus: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`,
    check: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>`,
    x: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"></path></svg>`,
    moreHorizontal: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>`,
    chevronRight: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>`,
    chevronRightSm: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>`,
    chevronDown: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>`,
    bookOpen: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M6.5 3A3.5 3.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20H11V5.2A3.7 3.7 0 0 0 6.5 3Zm11 0A3.7 3.7 0 0 0 13 5.2V20h5.5a2.5 2.5 0 0 0 2.5-2.5v-11A3.5 3.5 0 0 0 17.5 3Z"></path></svg>`,
    penLine: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M16.86 3.49a2.5 2.5 0 0 1 3.54 3.54L9.27 18.16a2 2 0 0 1-.88.51l-3.95 1.13a.65.65 0 0 1-.8-.8l1.13-3.95a2 2 0 0 1 .51-.88L16.86 3.49ZM4 20.5a.75.75 0 0 1 .75-.75h15.5a.75.75 0 0 1 0 1.5H4.75a.75.75 0 0 1-.75-.75Z"></path></svg>`,
    dial: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm4.7 8.2-5.4 5.4a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 0 1 1.4-1.4l1.9 1.9 4.7-4.7a1 1 0 1 1 1.4 1.4Z"></path></svg>`,
    habitsSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm4.7 8.2-5.4 5.4a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 0 1 1.4-1.4l1.9 1.9 4.7-4.7a1 1 0 1 1 1.4 1.4Z"></path></svg>`,
    flameSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13.5 2.3c.2-.3.7-.2.7.2 0 2.5 1.4 4.1 2.9 5.6C18.8 9.8 20 11.5 20 14a8 8 0 1 1-16 0c0-3.3 2-6.1 4.4-8.1.3-.2.7 0 .7.4-.1 1.2.4 2.3 1.2 3 .3-2.5 1.5-4.7 3.2-7Z"></path></svg>`,
    todosSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M19 3H5a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3Zm-2.3 7.2-5.4 5.4a1 1 0 0 1-1.4 0l-2.6-2.6a1 1 0 1 1 1.4-1.4l1.9 1.9 4.7-4.7a1 1 0 1 1 1.4 1.4Z"></path></svg>`,
    bookSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M6.5 3A3.5 3.5 0 0 0 3 6.5v11A2.5 2.5 0 0 0 5.5 20H11V5.2A3.7 3.7 0 0 0 6.5 3Zm11 0A3.7 3.7 0 0 0 13 5.2V20h5.5a2.5 2.5 0 0 0 2.5-2.5v-11A3.5 3.5 0 0 0 17.5 3Z"></path></svg>`,
    scoreSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 4a10 10 0 0 0-8.66 15 1.5 1.5 0 0 0 2.6-1.5 7 7 0 1 1 12.12 0 1.5 1.5 0 0 0 2.6 1.5A10 10 0 0 0 12 4Zm4.2 5.8a1.25 1.25 0 0 0-1.76 0l-3.1 3.1a2 2 0 1 0 2.82 2.82l3.1-3.1a1.25 1.25 0 0 0 0-1.76Z"></path></svg>`,
    trendSolid: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M4 5a1 1 0 0 1 1 1v11h14a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm15.7 3.3a1 1 0 0 1 0 1.4l-4.5 4.5a1 1 0 0 1-1.4 0L11 11.4l-3.3 3.3a1 1 0 0 1-1.4-1.4l4-4a1 1 0 0 1 1.4 0l2.8 2.8 3.8-3.8a1 1 0 0 1 1.4 0Z"></path></svg>`,
    timerSolid: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M10 2h4a1 1 0 1 1 0 2h-4a1 1 0 1 1 0-2Zm2 4a8.5 8.5 0 1 0 8.5 8.5A8.5 8.5 0 0 0 12 6Zm3.4 11.4a1 1 0 0 1-1.4 0l-2.7-2.7a1 1 0 0 1-.3-.7v-4a1 1 0 1 1 2 0v3.6l2.4 2.4a1 1 0 0 1 0 1.4Z"></path></svg>`,
    routinesSolid: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5Zm3.5 5.5a1 1 0 0 1 1.5-.86l5.5 3.36a1 1 0 0 1 0 1.72L10 17.08a1 1 0 0 1-1.5-.86V9.5Z"></path></svg>`,
    bellSolid: `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2a6.5 6.5 0 0 0-6.5 6.5v3.25l-1.36 2.72A1 1 0 0 0 5.03 16h13.94a1 1 0 0 0 .89-1.53L18.5 11.75V8.5A6.5 6.5 0 0 0 12 2Zm-2.5 16a2.5 2.5 0 0 0 5 0h-5Z"></path></svg>`,
    calendarSolid: `<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1Zm13 8H4v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9Z"></path></svg>`,
    starSolid: `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 2.6a1 1 0 0 1 .9.56l2.42 4.9 5.4.79a1 1 0 0 1 .56 1.7l-3.91 3.81.92 5.38a1 1 0 0 1-1.45 1.05L12 18.25l-4.84 2.54a1 1 0 0 1-1.45-1.05l.92-5.38-3.91-3.81a1 1 0 0 1 .56-1.7l5.4-.79 2.42-4.9A1 1 0 0 1 12 2.6Z"></path></svg>`,
    starOutline: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.6 5.27 5.82.85-4.21 4.1 1 5.79L12 16.27 6.79 19l1-5.79-4.21-4.1 5.82-.85L12 3Z"></path></svg>`,
    playSolid: `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7.5 4.9a1.2 1.2 0 0 1 1.82-1.02l10.2 6.1a1.2 1.2 0 0 1 0 2.04l-10.2 6.1A1.2 1.2 0 0 1 7.5 17.1V4.9Z"></path></svg>`
  };

  const MOOD_ICONS = {
    energized: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13.3 2.4a1 1 0 0 1 1.7.7v6.4h4.5a1 1 0 0 1 .8 1.6l-8.6 11a1 1 0 0 1-1.7-.7V15H5.5a1 1 0 0 1-.8-1.6l8.6-11Z"></path></svg>`,
    calm: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M19.5 4.2a1 1 0 0 1 .7 1c-.2 6.9-4.4 12.1-11.2 12.8l-2.6 2.6a1 1 0 1 1-1.4-1.4l2.3-2.3A7.5 7.5 0 0 1 14.5 5.2c1.6-.6 3.4-.9 5-1Z"></path></svg>`,
    focused: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6Zm0 3.5a2.5 2.5 0 1 0 2.5 2.5A2.5 2.5 0 0 0 12 9.5Z"></path></svg>`,
    tired: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M13.5 3.1a9 9 0 1 0 7.4 14.3 1 1 0 0 0-1.15-1.5 7 7 0 0 1-8.75-8.75 1 1 0 0 0-1.5-1.15 9.1 9.1 0 0 1 4-2.9Z"></path></svg>`,
    stressed: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7.5 16h9.7a4.3 4.3 0 0 0 .5-8.57A5.5 5.5 0 0 0 7.12 6.2 4.9 4.9 0 0 0 7.5 16Zm1 2.2a1 1 0 0 1 1.4.2l.6.8a1 1 0 0 1-1.6 1.2l-.6-.8a1 1 0 0 1 .2-1.4Zm5 0a1 1 0 0 1 1.4.2l.6.8a1 1 0 0 1-1.6 1.2l-.6-.8a1 1 0 0 1 .2-1.4Z"></path></svg>`
  };

  function iconSvg(name) {
    return UI_ICONS[name] || "";
  }

  function moodIconSvg(moodId) {
    return MOOD_ICONS[moodId] || "";
  }

  function ringSvg(percent, size = 112, stroke = 7) {
    const cx = size / 2;
    const cy = size / 2;
    const outerR = size / 2 - 2;
    const tickInset = 8;
    const r = (size - stroke) / 2 - tickInset;
    const c = 2 * Math.PI * r;
    const offset = c - (Math.max(0, Math.min(100, percent)) / 100) * c;
    const ticks = Array.from({ length: 12 }, (_, idx) => {
      const deg = idx * 30;
      const major = idx % 3 === 0;
      const len = major ? 5 : 3;
      const cls = major ? "ring-tick ring-tick--major" : "ring-tick";
      return `<line class="${cls}" x1="${cx}" y1="${(cx - outerR).toFixed(2)}" x2="${cx}" y2="${(cx - outerR + len).toFixed(2)}" transform="rotate(${deg} ${cx} ${cy})"></line>`;
    }).join("");
    return `
      <svg class="ring-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <g class="ring-ticks">${ticks}</g>
        <g class="ring-arcs" transform="rotate(-90 ${cx} ${cy})">
          <circle class="ring-track" cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" stroke-width="${stroke}"></circle>
          <circle class="ring-fill" cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" stroke-width="${stroke}"
            stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
        </g>
      </svg>`;
  }

  /* -------------------- Render Header & Navigation -------------------- */
  function updateHeader() {
    const titles = {
      today: "ColdStarter",
      todos: "To-Dos",
      routines: routinesSubTab === "pomodoro" ? "Pomodoro Focus" : "Timed Routines",
      journal: "Daily Journal",
      score: "Momentum"
    };
    const crumbs = {
      today: "Habits",
      todos: "To-Dos",
      routines: routinesSubTab === "pomodoro" ? "Focus timer" : "Routines",
      journal: "Journal",
      score: "Score"
    };
    document.getElementById("topbar-title").textContent = titles[currentTab] || "ColdStarter";
    const crumbEl = document.getElementById("desktop-crumb");
    if (crumbEl) crumbEl.textContent = crumbs[currentTab] || "Habits";
    document.getElementById("topbar-date").textContent = new Date().toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric"
    });
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === currentTab);
    });
  }

  function isEditableElement(el) {
    if (!el || el === document.body) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const type = String(el.type || "text").toLowerCase();
      return !["button", "submit", "reset", "checkbox", "radio", "hidden"].includes(type);
    }
    return false;
  }

  function hasFocusedMainInput(container = document.getElementById("main-content")) {
    const active = document.activeElement;
    return Boolean(container && active && container.contains(active) && isEditableElement(active));
  }

  function handleSyncedStateMerge() {
    if (currentTab === "todos") {
      const listContainer = document.getElementById("todo-list-container");
      if (listContainer) {
        if (hasFocusedMainInput(listContainer)) {
          pendingSyncRender = true;
          return;
        }
        renderTodosList();
        return;
      }
    }
    if (hasFocusedMainInput()) {
      pendingSyncRender = true;
      return;
    }
    render();
  }

  function render() {
    pendingSyncRender = false;
    updateHeader();
    const root = document.getElementById("main-content");
    if (currentTab === "today") root.innerHTML = renderTodayTab();
    else if (currentTab === "todos") {
      if (root.querySelector("#todo-add-form") && root.querySelector("#todo-list-container")) {
        renderTodosList();
        return;
      }
      root.innerHTML = renderTodosTab();
    }
    else if (currentTab === "routines") root.innerHTML = renderRoutinesTab();
    else if (currentTab === "journal") root.innerHTML = renderJournalTab();
    else if (currentTab === "score") root.innerHTML = renderScoreTab();
    bindViewEvents();
  }

  function renderQuickStartCard(doneHabitsToday, journalWritten) {
    if (state.settings.quickStartDismissed) return "";
    const pomoState = window.ColdStartPomodoro?.getState?.();
    const steps = [
      {
        id: "name",
        label: "Set your display name",
        done: Boolean(state.settings.name && state.settings.name.trim() && state.settings.name.trim() !== "Friend"),
        cta: "Set",
        action: "qs-open-guide"
      },
      {
        id: "habit",
        label: "Check in one habit",
        done: doneHabitsToday > 0,
        cta: "Check in",
        action: "qs-focus-habits"
      },
      {
        id: "pomodoro",
        label: "Start a focus session or reminder",
        done: activeReminders().length > 0 || (pomoState?.completedToday || 0) > 0,
        cta: "Open",
        action: "qs-open-pomodoro"
      },
      {
        id: "journal",
        label: "Write a journal entry",
        done: journalWritten,
        cta: "Write",
        action: "go-tab",
        tab: "journal"
      }
    ];
    const completed = steps.filter(s => s.done).length;
    const scaleX = (completed / steps.length).toFixed(3);

    return `
      <section class="card qs-card" id="quick-start-card" aria-label="Getting started checklist">
        <div class="qs-head">
          <div class="qs-title-row">
            <h3 class="qs-title">Getting started</h3>
            <span class="mono-meta">${completed}/${steps.length}</span>
          </div>
          <div class="qs-head-actions">
            <button type="button" class="btn-ghost btn-sm" data-action="qs-open-guide">Guide</button>
            <button type="button" class="icon-btn icon-btn--sm" data-action="qs-dismiss" aria-label="Dismiss getting started">${iconSvg("x")}</button>
          </div>
        </div>
        <div class="qs-progress-track">
          <div class="qs-progress-fill" style="transform:scaleX(${scaleX})"></div>
        </div>
        <div class="qs-list">
          ${steps.map(s => `
            <button type="button" class="qs-step-btn ${s.done ? "done" : ""}" data-action="${s.action}" ${s.tab ? `data-tab="${s.tab}"` : ""}>
              <span class="qs-step-left">
                <span class="qs-check">${s.done ? iconSvg("check") : ""}</span>
                <span class="qs-step-label">${esc(s.label)}</span>
              </span>
              <span class="qs-step-arrow">
                ${s.done ? `<span class="qs-step-done">Done</span>` : `<span>${s.cta}</span>${iconSvg("chevronRight")}`}
              </span>
            </button>
          `).join("")}
        </div>
      </section>
    `;
  }

  /* -------------------- TAB 1: HABITS & DAILY CHECK-INS -------------------- */
  function renderTodayTab() {
    const today = dateKey();
    const todayDate = parseDateKey(today);
    const weekday = todayDate.toLocaleDateString(undefined, { weekday: "long" });
    const monthDay = todayDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const summary = momentumSummary();
    const days7 = lastNDays(7, today);
    const habits = activeHabits();
    const doneHabitsToday = habits.filter(h => isHabitDoneOn(h, today)).length;
    const habitsPct = habits.length > 0 ? Math.round((doneHabitsToday / habits.length) * 100) : 0;
    const allOpenTodos = activeTodos().filter(t => !t.completed);
    const openTodos = allOpenTodos.length;
    const dueTodayTodos = allOpenTodos.filter(t => {
      if (t.dueDate && Number.isFinite(Date.parse(t.dueDate))) {
        return dateKey(new Date(Date.parse(t.dueDate))) <= today;
      }
      return Boolean(t.due && t.due <= today);
    }).length;
    const todayJournal = state.journal[today];
    const journalWritten = hasJournalContent(todayJournal);
    const moodObj = MOODS.find(m => m.id === todayJournal?.mood);

    const delta = summary.todayScore - summary.avg7;
    const deltaHtml = delta > 0
      ? `<span class="delta-pos">+${delta}</span> vs 7-day avg`
      : delta < 0
        ? `<span class="delta-neg">${delta}</span> vs 7-day avg`
        : `Matches 7-day avg`;

    const barsHtml = summary.scores7.map(d => {
      const scaleY = Math.max(0.05, d.score / 100).toFixed(3);
      return `
        <div class="cadence-col ${d.key === today ? "is-today" : ""}">
          <div class="cadence-bar-track">
            <div class="cadence-bar-fill" style="transform:scaleY(${scaleY})"></div>
          </div>
          <span class="cadence-lbl">${shortDay(d.key)}</span>
        </div>`;
    }).join("");

    const habitsHtml = habits.length === 0
      ? `<div class="empty-state">
           <div class="empty-state-icon">${iconSvg("dial")}</div>
           <p>No habits yet — add a daily check-in to begin</p>
           <button type="button" class="btn-gold" data-action="add-habit">${iconSvg("plus")}<span>Add habit</span></button>
         </div>`
      : `<div class="habit-list">${habits.map(h => {
          const streak = habitStreak(h);
          const doneToday = isHabitDoneOn(h, today);
          const todayVal = habitValueOn(h, today);
          const sub = h.type === "measurable"
            ? `${todayVal} / ${h.target} ${esc(h.unit || "")} today`
            : (doneToday ? "Done today" : "Not checked in");

          const cells = days7.map(k => {
            const val = habitValueOn(h, k);
            const done = isHabitDoneOn(h, k);
            const partial = !done && h.type === "measurable" && val > 0;
            const inner = done
              ? iconSvg("check")
              : (partial ? (val >= 100 ? "99+" : String(val)) : "");
            return `
              <div class="day-cell ${k === today ? "is-today" : ""}">
                <span class="day-lbl">${shortDay(k)}</span>
                <button type="button" class="day-box ${done ? "checked" : partial ? "partial" : ""}"
                  data-action="toggle-checkin" data-id="${esc(h.id)}" data-day="${k}"
                  aria-label="${esc(h.name)} on ${k}">
                  ${inner}
                </button>
              </div>`;
          }).join("");

          return `
            <article class="habit-card ${doneToday ? "done-today" : ""}" style="--h-accent:${esc(h.color || "#f5b942")}">
              <div class="habit-info">
                <span class="habit-dot-box" aria-hidden="true"><span class="habit-dot"></span></span>
                <div class="habit-title-wrap">
                  <div class="habit-name">${esc(h.name)}</div>
                  <div class="habit-meta">${sub}</div>
                </div>
              </div>
              <div class="habit-days">${cells}</div>
              <div class="habit-right">
                <span class="streak-badge ${streak > 0 ? "hot" : ""}">${streak}d</span>
                <button type="button" class="icon-btn icon-btn--sm"
                  data-action="edit-habit" data-id="${esc(h.id)}" aria-label="Edit habit">${iconSvg("moreHorizontal")}</button>
              </div>
            </article>`;
        }).join("")}</div>`;

    return `
      <div class="today-wrap">
        <div class="today-header">
          <h2 class="today-heading"><span>${esc(weekday)}</span> <span class="today-heading-muted">${esc(monthDay)}</span></h2>
          <button type="button" class="btn-gold btn-sm" data-action="add-habit">${iconSvg("plus")}<span>Add habit</span></button>
        </div>

        <section class="today-stats" aria-label="Daily summary">
          <div class="today-stat">
            <span class="today-stat-icon is-habits">${iconSvg("habitsSolid")}</span>
            <div class="today-stat-label">Habits today</div>
            <div class="today-stat-val">${doneHabitsToday}/${habits.length}</div>
            <div class="today-stat-sub">${habits.length > 0 ? `${habitsPct}% complete` : "No habits yet"}</div>
          </div>
          <div class="today-stat">
            <span class="today-stat-icon is-habits">${iconSvg("flameSolid")}</span>
            <div class="today-stat-label">Best streak</div>
            <div class="today-stat-val">${summary.bestStreak}d</div>
            <div class="today-stat-sub">${summary.bestStreak > 0 ? "Active run" : "Start a streak"}</div>
          </div>
          <button type="button" class="today-stat today-stat--btn" data-action="go-tab" data-tab="todos">
            <span class="today-stat-icon is-todos">${iconSvg("todosSolid")}</span>
            <div class="today-stat-label">Open to-dos</div>
            <div class="today-stat-val">${openTodos}</div>
            <div class="today-stat-sub">${dueTodayTodos > 0 ? `${dueTodayTodos} due today` : openTodos > 0 ? "In queue" : "All clear"}</div>
          </button>
        </section>

        <section class="today-overview" aria-label="Momentum and context">
          <div class="card momentum-card">
            <div class="momentum-head">
              <div>
                <h3 class="section-title">Momentum</h3>
                <div class="momentum-delta">${deltaHtml}</div>
              </div>
              <button type="button" class="momentum-link" data-action="go-tab" data-tab="score">
                <span>Score</span>
                ${iconSvg("chevronRight")}
              </button>
            </div>
            <div class="momentum-body">
              <button type="button" class="ring-wrap ring-wrap--btn" data-action="go-tab" data-tab="score" aria-label="View momentum breakdown">
                ${ringSvg(summary.momentum, 112, 7)}
                <div class="ring-value">
                  <span class="ring-number">${summary.momentum}</span>
                  <span class="ring-label">score</span>
                </div>
              </button>
              <div class="cadence-chart" aria-label="7-day momentum cadence">
                <div class="cadence-y-axis" aria-hidden="true">
                  <span>100</span>
                  <span>50</span>
                  <span>0</span>
                </div>
                <div class="cadence-plot">
                  <div class="cadence-gridlines" aria-hidden="true">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  <div class="cadence-bars">${barsHtml}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="today-side-col">
            <button type="button" class="card journal-banner" data-action="go-tab" data-tab="journal">
              <div class="journal-banner-head">
                <span class="journal-banner-title">
                  ${journalWritten ? iconSvg("bookOpen") : iconSvg("penLine")}
                  <span>Daily journal</span>
                </span>
                <span class="mono-meta">${journalWritten ? (moodObj ? esc(moodObj.label) : "Logged") : "Not logged"}</span>
              </div>
              <div class="journal-banner-sub">${journalWritten
                ? esc(todayJournal.win || todayJournal.note || todayJournal.grateful || "Tap to view today's entry")
                : "Log today's mood and highlight"}</div>
              <div class="journal-banner-foot">
                <span>${journalWritten ? "View" : "Write"}</span>
                ${iconSvg("chevronRight")}
              </div>
            </button>

            ${renderQuickStartCard(doneHabitsToday, journalWritten)}
          </div>
        </section>

        <section aria-labelledby="today-habits-title">
          <div class="section-head" id="today-habits-head">
            <h3 class="section-title" id="today-habits-title">Daily habits</h3>
            <span class="section-meta mono-meta">${doneHabitsToday} of ${habits.length} done today</span>
          </div>
          ${habitsHtml}
        </section>
      </div>
    `;
  }

  /* -------------------- TAB 2: TO-DOS -------------------- */
  function formatTodoMeta(t, today, nowMs) {
    const hasIso = Boolean(t.dueDate && Number.isFinite(Date.parse(t.dueDate)));
    if (hasIso) {
      const dt = new Date(Date.parse(t.dueDate));
      const overdue = !t.completed && (t.hasReminder ? dt.getTime() < nowMs : dateKey(dt) < today);
      const label = formatTodoSchedule(dt, Boolean(t.hasReminder));
      return {
        text: label,
        overdue,
        isReminder: Boolean(t.hasReminder)
      };
    }
    if (t.due) {
      const overdue = !t.completed && t.due < today;
      return {
        text: formatPrettyDate(t.due),
        overdue,
        isReminder: false
      };
    }
    return null;
  }

  function renderTodosListHtml() {
    const today = dateKey();
    const nowMs = Date.now();
    const todos = activeTodos();
    const open = todos
      .filter(t => !t.completed)
      .sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0) || b.createdAt - a.createdAt);
    const done = todos
      .filter(t => t.completed)
      .sort((a, b) => (b.completedAt || b.createdAt) - (a.completedAt || a.createdAt));

    const renderItem = t => {
      const meta = formatTodoMeta(t, today, nowMs);
      const tagsHtml = Array.isArray(t.tags) && t.tags.length > 0
        ? `<div class="todo-tags">${t.tags
            .map(tag => `<span class="todo-tag ${tag.startsWith("!") ? "todo-tag--priority" : ""}">${esc(tag)}</span>`)
            .join("")}</div>`
        : "";
      const dueHtml = meta
        ? `<div class="todo-due ${meta.overdue ? "overdue" : ""} ${meta.isReminder ? "has-reminder" : ""}">
            ${meta.isReminder ? `<span class="todo-bell-icon" aria-hidden="true">${iconSvg("bellSolid")}</span>` : ""}
            <span>${meta.overdue ? "Overdue · " : meta.isReminder ? "" : "Due · "}${esc(meta.text)}</span>
          </div>`
        : "";

      return `
        <div class="todo-item ${t.completed ? "completed" : ""}" data-todo-id="${esc(t.id)}">
          <button type="button" class="todo-check" data-action="toggle-todo" data-id="${esc(t.id)}" aria-label="Toggle to-do">${t.completed ? iconSvg("check") : ""}</button>
          <div class="todo-body" data-action="edit-todo" data-id="${esc(t.id)}" role="button" tabindex="0">
            <div class="todo-text">${esc(t.text)}</div>
            ${dueHtml || tagsHtml ? `<div class="todo-meta-row">${dueHtml}${tagsHtml}</div>` : ""}
          </div>
          <button type="button" class="star-btn ${t.starred ? "starred" : ""}" data-action="star-todo" data-id="${esc(t.id)}" aria-label="Star to-do">
            ${t.starred ? iconSvg("starSolid") : iconSvg("starOutline")}
          </button>
          <button type="button" class="star-btn todo-delete-btn" data-action="delete-todo" data-id="${esc(t.id)}" aria-label="Delete to-do">${iconSvg("x")}</button>
        </div>`;
    };

    return `
      <div class="section-head">
        <h3 class="section-title">Open (${open.length})</h3>
      </div>
      ${open.length === 0
        ? `<div class="empty-state"><div class="empty-state-icon is-habits">${iconSvg("habitsSolid")}</div><p>All clear — nothing left in your queue</p></div>`
        : open.map(renderItem).join("")}

      ${done.length > 0 ? `
        <div class="section-head todo-completed-head">
          <button type="button" class="btn-ghost btn-sm" data-action="toggle-done-todos">
            ${showCompletedTodos ? iconSvg("chevronDown") : iconSvg("chevronRightSm")}
            <span>Completed (${done.length})</span>
          </button>
          <button type="button" class="btn-danger btn-sm" data-action="clear-done-todos">Clear</button>
        </div>
        ${showCompletedTodos ? done.map(renderItem).join("") : ""}
      ` : ""}
    `;
  }

  function renderTodosList() {
    const container = document.getElementById("todo-list-container");
    if (!container) return false;
    container.innerHTML = renderTodosListHtml();
    bindTodoListEvents(container);
    return true;
  }

  function getSmartScheduleKey(parsed) {
    if (!parsed || !parsed.dueDate) return "";
    return `${parsed.dueDate.getTime()}|${parsed.hasExplicitTime ? "1" : "0"}`;
  }

  function renderSmartPreviewHtml(parsed, ignoreSchedule) {
    if (!parsed) return "";
    const hasSchedule = Boolean(parsed.dueDate && !ignoreSchedule);
    const hasTags = Array.isArray(parsed.tags) && parsed.tags.length > 0;
    if (!hasSchedule && !hasTags) return "";

    const displayTitle = parsed.cleanTitle || parsed.rawInput.trim();
    const scheduleLabel = hasSchedule ? formatTodoSchedule(parsed.dueDate, parsed.hasExplicitTime) : "";
    const tagsHtml = hasTags
      ? parsed.tags
          .map(tag => `<span class="smart-preview-tag ${tag.startsWith("!") ? "is-priority" : ""}">${esc(tag)}</span>`)
          .join("")
      : "";

    return `
      <div class="smart-preview-main">
        <div class="smart-preview-title-row">
          <span class="smart-preview-label">Task</span>
          <span class="smart-preview-title">${esc(displayTitle || "Untitled task")}</span>
        </div>
        <div class="smart-preview-chips">
          ${hasSchedule ? `
            <span class="smart-preview-pill ${parsed.hasExplicitTime ? "is-reminder" : ""}">
              <span aria-hidden="true">${parsed.hasExplicitTime ? iconSvg("bellSolid") : iconSvg("calendarSolid")}</span>
              <span>${esc(scheduleLabel)}</span>
            </span>
          ` : ""}
          ${tagsHtml}
        </div>
      </div>
      ${hasSchedule ? `
        <button type="button" class="smart-preview-clear" data-action="clear-smart-reminder" title="Clear detected reminder" aria-label="Clear detected reminder">
          <span>Clear</span>
          ${iconSvg("x")}
        </button>
      ` : ""}
    `;
  }

  function renderTodosTab() {
    const initialParsed = parseSmartTaskSafe(todoDraft.text);
    const scheduleKey = getSmartScheduleKey(initialParsed);
    const ignoreSchedule = Boolean(todoDraft.ignoreParsedSchedule && scheduleKey && scheduleKey === todoDraft.ignoredScheduleKey);
    const activeTokens = ignoreSchedule
      ? initialParsed.tokens.filter(tok => tok.type === "tag" || tok.type === "priority")
      : initialParsed.tokens;
    const backdropHtml = renderHighlightedInputHtml(todoDraft.text, activeTokens);
    const previewHtml = renderSmartPreviewHtml(initialParsed, ignoreSchedule);

    return `
      <div class="tab-wrap">
        <form id="todo-add-form" class="card todo-add-card">
          <div class="todo-add-bar">
            <div class="smart-input-wrap">
              <div id="todo-input-backdrop" class="smart-input-backdrop" aria-hidden="true">${backdropHtml}</div>
              <input
                id="todo-input"
                class="smart-input-field"
                type="text"
                placeholder="Add task… e.g. class 8pm #chem"
                autocomplete="off"
                autocorrect="off"
                spellcheck="false"
                value="${esc(todoDraft.text)}"
              />
            </div>
            <button type="submit" class="btn-gold">Add</button>
          </div>
          <div id="smart-preview-bar" class="smart-preview-bar ${previewHtml ? "" : "hidden"}" aria-live="polite">
            ${previewHtml}
          </div>
          <div class="todo-options-row">
            <input id="todo-due-input" class="input todo-due-input" type="date" value="${esc(todoDraft.due)}" />
            <button type="button" id="todo-star-toggle" class="btn-ghost btn-sm ${todoDraft.starred ? "is-starred" : ""}" data-starred="${todoDraft.starred ? "1" : "0"}">${todoDraft.starred ? iconSvg("starSolid") : iconSvg("starOutline")}<span>Priority</span></button>
          </div>
        </form>

        <div id="todo-list-container">
          ${renderTodosListHtml()}
        </div>
      </div>
    `;
  }

  /* -------------------- TAB 3: TIMED ROUTINES -------------------- */
  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m === 0) return `${r}s`;
    if (r === 0) return `${m}m`;
    return `${m}m ${r}s`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function renderRoutinesTab() {
    const switcherHtml = `
      <div class="timers-segmented" role="tablist" aria-label="Timer views">
        <button type="button" class="timers-seg-btn ${routinesSubTab === "pomodoro" ? "active" : ""}" data-action="set-routines-subtab" data-subtab="pomodoro">
          ${iconSvg("timerSolid")}
          <span>Pomodoro</span>
        </button>
        <button type="button" class="timers-seg-btn ${routinesSubTab === "routines" ? "active" : ""}" data-action="set-routines-subtab" data-subtab="routines">
          ${iconSvg("routinesSolid")}
          <span>Routines</span>
        </button>
      </div>
    `;

    if (routinesSubTab === "pomodoro" && window.ColdStartPomodoro) {
      return `<div class="tab-wrap">${switcherHtml}${window.ColdStartPomodoro.renderView()}</div>`;
    }

    const today = dateKey();
    const routines = activeRoutines();
    const listHtml = routines.length === 0
      ? `<div class="empty-state">
           <div class="empty-state-icon is-timer">${iconSvg("timerSolid")}</div>
           <p>Build a timed morning, focus, or wind-down routine</p>
           <button class="btn-gold" data-action="add-routine">${iconSvg("plus")}<span>Create routine</span></button>
         </div>`
      : routines.map(r => {
          const totalSec = r.steps.reduce((a, s) => a + (Number(s.seconds) || 0), 0);
          const doneToday = Boolean(r.completions?.[today]);
          const streak = routineStreak(r);
          return `
            <article class="routine-card" style="--r-accent:${esc(r.color || "#6EC1FF")}">
              <div class="routine-head">
                <div class="habit-info">
                  <span class="habit-dot-box" aria-hidden="true"><span class="habit-dot" style="background:${esc(r.color || "#6EC1FF")}"></span></span>
                  <div class="habit-title-wrap">
                    <div class="habit-name">${esc(r.name)}</div>
                    <div class="habit-meta">${r.steps.length} steps · ${formatDuration(totalSec)}${doneToday ? " · Done today" : ""}</div>
                  </div>
                </div>
                <span class="streak-badge streak-badge--icon ${streak > 0 ? "hot" : ""}">
                  <span class="streak-icon is-habits">${iconSvg("flameSolid")}</span>
                  <span>${streak}d</span>
                </span>
              </div>
              <div class="routine-steps-preview">
                ${r.steps.map(s => `<span class="step-chip">${esc(s.title)} · ${s.seconds > 0 ? formatDuration(s.seconds) : "Check"}</span>`).join("")}
              </div>
              <div class="routine-actions">
                <button type="button" class="btn-gold btn-sm" style="flex:1" data-action="play-routine" data-id="${esc(r.id)}">
                  ${iconSvg("playSolid")}
                  <span>${doneToday ? "Run again" : "Start routine"}</span>
                </button>
                <button type="button" class="btn-ghost btn-sm" data-action="edit-routine" data-id="${esc(r.id)}">Edit</button>
              </div>
            </article>`;
        }).join("");

    return `
      <div class="tab-wrap">
        ${switcherHtml}
        <div class="section-head">
          <div>
            <h3 class="section-title">Your routines</h3>
            <span class="section-meta">Step-by-step countdown player</span>
          </div>
          <button type="button" class="btn-gold btn-sm" data-action="add-routine">${iconSvg("plus")}<span>Routine</span></button>
        </div>
        ${listHtml}
      </div>
    `;
  }

  /* -------------------- TAB 4: DAILY MICRO-JOURNAL -------------------- */
  function renderJournalTab() {
    const today = dateKey();
    const days14 = lastNDays(14, today);
    const entry = state.journal[selectedJournalDate] || { mood: "", win: "", grateful: "", focus: "", note: "" };

    const stripHtml = days14.map(k => {
      const dt = parseDateKey(k);
      const has = hasJournalContent(state.journal[k]);
      return `
        <button type="button" class="date-pill ${k === selectedJournalDate ? "active" : ""}"
          data-action="select-journal-date" data-day="${k}">
          <span class="date-pill-dow">${shortDay(k)}</span>
          <span class="date-pill-num">${dt.getDate()}</span>
          ${has ? `<span class="date-pill-dot"></span>` : `<span style="height:7px"></span>`}
        </button>`;
    }).join("");

    const moodsHtml = MOODS.map(m => `
      <button type="button" class="mood-btn ${entry.mood === m.id ? "active" : ""}"
        data-action="set-mood" data-mood="${m.id}">
        <span class="mood-icon">${moodIconSvg(m.id)}</span>
        <span>${m.label}</span>
      </button>`).join("");

    const recentKeys = Object.keys(state.journal)
      .filter(k => hasJournalContent(state.journal[k]))
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 12);

    const words = [entry.win, entry.grateful, entry.focus, entry.note]
      .join(" ").trim().split(/\s+/).filter(Boolean).length;

    const timelineHtml = recentKeys.length === 0
      ? `<div class="empty-state"><p>Your saved daily notes will appear here</p></div>`
      : recentKeys.map(k => {
          const e = state.journal[k];
          const mood = MOODS.find(m => m.id === e.mood);
          const snippet = [e.win, e.grateful, e.note, e.focus].filter(Boolean).join(" · ");
          return `
            <button type="button" class="timeline-entry" data-action="select-journal-date" data-day="${k}">
              <div class="timeline-head">
                <span class="timeline-date">${esc(formatPrettyDate(k))}</span>
                ${mood ? `<span class="timeline-mood">${moodIconSvg(mood.id)}<span>${esc(mood.label)}</span></span>` : ""}
              </div>
              <div class="timeline-snippet">${esc(snippet || "Mood check-in")}</div>
            </button>`;
        }).join("");

    return `
      <div class="tab-wrap">
        <div class="date-strip" id="journal-date-strip">${stripHtml}</div>

        <section class="card">
          <div class="section-head journal-card-head">
            <h3 class="section-title">${esc(formatPrettyDate(selectedJournalDate))}</h3>
            <span class="streak-badge streak-badge--icon ${journalStreak() > 0 ? "hot" : ""}">
              <span class="streak-icon is-journal">${iconSvg("bookSolid")}</span>
              <span>${journalStreak()}d</span>
            </span>
          </div>

          <label class="prompt-label">How do you feel?</label>
          <div class="mood-row">${moodsHtml}</div>

          <div class="prompt-group">
            <label class="prompt-label" for="j-win">Highlight / win of the day</label>
            <input id="j-win" class="input" type="text" data-jfield="win"
              placeholder="One small thing that went well" value="${esc(entry.win || "")}" />
          </div>

          <div class="prompt-group">
            <label class="prompt-label" for="j-grateful">Grateful for</label>
            <input id="j-grateful" class="input" type="text" data-jfield="grateful"
              placeholder="Something you appreciate today" value="${esc(entry.grateful || "")}" />
          </div>

          <div class="prompt-group">
            <label class="prompt-label" for="j-focus">One focus for tomorrow</label>
            <input id="j-focus" class="input" type="text" data-jfield="focus"
              placeholder="Your #1 priority next" value="${esc(entry.focus || "")}" />
          </div>

          <div class="prompt-group" style="margin-bottom:4px">
            <label class="prompt-label" for="j-note">Quick reflection</label>
            <textarea id="j-note" class="textarea" data-jfield="note"
              placeholder="Clear your head in a few lines">${esc(entry.note || "")}</textarea>
          </div>

          <div class="journal-status">
            <span id="journal-word-count">${words} ${words === 1 ? "word" : "words"}</span>
            <span id="journal-saved-label" class="journal-saved-label">${iconSvg("check")}<span>Saved locally</span></span>
          </div>
        </section>

        <div>
          <div class="section-head">
            <h3 class="section-title">Recent entries</h3>
            <span class="section-meta">${recentKeys.length} saved</span>
          </div>
          ${timelineHtml}
        </div>
      </div>
    `;
  }

  /* -------------------- TAB 5: MOMENTUM SCORE -------------------- */
  function renderScoreTab() {
    const today = dateKey();
    const summary = momentumSummary();
    const days14 = lastNDays(14, today);
    const series = days14.map(k => ({ key: k, score: dayScore(k) }));

    // Build SVG area chart
    const W = 320, H = 135, padX = 12, padY = 14;
    const stepX = (W - padX * 2) / (series.length - 1);
    const pts = series.map((d, i) => {
      const x = padX + i * stepX;
      const y = H - padY - (d.score / 100) * (H - padY * 2);
      return { ...d, x, y };
    });
    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${H - padY} L${pts[0].x.toFixed(1)},${H - padY} Z`;

    const activePt = pts.find(p => p.key === selectedScoreDay) || pts[pts.length - 1];

    const habits = activeHabits();
    const breakdownHtml = habits.length === 0
      ? `<p class="section-meta">Add habits to see 14-day consistency breakdown</p>`
      : habits.map(h => {
          const hits = days14.filter(k => isHabitDoneOn(h, k)).length;
          const pct = Math.round((hits / days14.length) * 100);
          return `
            <div class="breakdown-row">
              <span class="breakdown-name">
                <span class="habit-dot" style="background:${esc(h.color || "#5CE1E6")}"></span>
                <span>${esc(h.name)}</span>
              </span>
              <div class="breakdown-track">
                <div class="breakdown-fill" style="width:${pct}%;background:${esc(h.color || "#5CE1E6")}"></div>
              </div>
              <span class="breakdown-pct">${pct}%</span>
            </div>`;
        }).join("");

    return `
      <div class="tab-wrap">
        <section class="card score-hero-card">
          <div class="ring-wrap ring-wrap--lg">
            ${ringSvg(summary.momentum, 158, 12)}
            <div class="ring-value">
              <span class="ring-number">${summary.momentum}</span>
              <span class="ring-label">Momentum</span>
            </div>
          </div>
          <p class="section-meta" style="margin:0">Blends today (${summary.todayScore}%) + 7-day consistency (${summary.avg7}%)</p>
        </section>

        <div class="stat-grid">
          <div class="stat-card">
            <span class="today-stat-icon is-score">${iconSvg("scoreSolid")}</span>
            <div class="stat-label">Today</div>
            <div class="stat-val">${summary.todayScore}%</div>
            <div class="stat-sub">Habits · Routines · Journal</div>
          </div>
          <div class="stat-card">
            <span class="today-stat-icon is-timer">${iconSvg("trendSolid")}</span>
            <div class="stat-label">7-Day Avg</div>
            <div class="stat-val">${summary.avg7}%</div>
            <div class="stat-sub">Rolling consistency</div>
          </div>
          <div class="stat-card">
            <span class="today-stat-icon is-habits">${iconSvg("flameSolid")}</span>
            <div class="stat-label">Best Streak</div>
            <div class="stat-val">${summary.bestStreak}d</div>
            <div class="stat-sub">Active habit/routine</div>
          </div>
          <div class="stat-card">
            <span class="today-stat-icon is-journal">${iconSvg("bookSolid")}</span>
            <div class="stat-label">Journal Streak</div>
            <div class="stat-val">${summary.jStreak}d</div>
            <div class="stat-sub">Consecutive days</div>
          </div>
        </div>

        <section class="card">
          <div class="section-head" style="margin:0 0 6px">
            <h3 class="section-title">14-day trend</h3>
            <span class="section-meta mono-meta" style="color:var(--accent-score)">${esc(formatPrettyDate(activePt.key))}: ${activePt.score}%</span>
          </div>
          <div class="chart-box">
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%">
              <defs>
                <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#F5B942" stop-opacity="0.32"></stop>
                  <stop offset="100%" stop-color="#F5B942" stop-opacity="0.0"></stop>
                </linearGradient>
              </defs>
              <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="rgba(255,255,255,0.06)" stroke-width="1"></line>
              <line x1="${padX}" y1="${H / 2}" x2="${W - padX}" y2="${H / 2}" stroke="rgba(255,255,255,0.04)" stroke-dasharray="3 3" stroke-width="1"></line>
              <path d="${areaPath}" fill="url(#goldArea)"></path>
              <path d="${linePath}" fill="none" stroke="#F5B942" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></path>
              ${pts.map(p => `
                <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.key === activePt.key ? 5.5 : 3.2}"
                  fill="${p.key === activePt.key ? "#FFF2CC" : "#F5B942"}"
                  stroke="#1C1C20" stroke-width="1.5"
                  style="cursor:pointer" data-action="select-score-day" data-day="${p.key}"></circle>
              `).join("")}
            </svg>
          </div>
        </section>

        <section class="card">
          <div class="section-head" style="margin:0 0 12px">
            <h3 class="section-title">Habit consistency (14d)</h3>
          </div>
          ${breakdownHtml}
        </section>
      </div>
    `;
  }

  /* -------------------- Modals -------------------- */
  function openModal(html) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `<div class="modal-sheet">${html}</div>`;
    root.classList.remove("hidden");
  }

  function closeModal() {
    if (player && player.interval) {
      clearInterval(player.interval);
    }
    player = null;
    const root = document.getElementById("modal-root");
    root.classList.add("hidden");
    root.innerHTML = "";
  }

  function openHabitModal(habitId = null) {
    const existing = habitId ? state.habits.find(h => h.id === habitId && !h.deletedAt) : null;
    const h = existing || { name: "", emoji: "🔥", color: "#f5b942", type: "yes_no", target: 1, unit: "" };

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${existing ? "Edit Habit" : "New Habit"}</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <form id="habit-form">
        <div class="field">
          <label>Habit Name</label>
          <input id="hf-name" class="input" type="text" required maxlength="40" placeholder="e.g. Read 20 pages" value="${esc(h.name)}" />
        </div>
        <div class="field">
          <label>Icon</label>
          <div class="emoji-row">
            ${EMOJIS.map(em => `<button type="button" class="emoji-chip ${h.emoji === em ? "active" : ""}" data-pick-emoji="${em}">${em}</button>`).join("")}
          </div>
          <input id="hf-emoji" type="hidden" value="${esc(h.emoji)}" />
        </div>
        <div class="field">
          <label>Accent Color</label>
          <div class="swatch-row">
            ${COLORS.map(col => `<button type="button" class="swatch ${h.color === col ? "active" : ""}" style="background:${col}" data-pick-color="${col}"></button>`).join("")}
          </div>
          <input id="hf-color" type="hidden" value="${esc(h.color)}" />
        </div>
        <div class="field">
          <label>Tracking Type</label>
          <select id="hf-type" class="input">
            <option value="yes_no" ${h.type === "yes_no" ? "selected" : ""}>Yes / No Check-in</option>
            <option value="measurable" ${h.type === "measurable" ? "selected" : ""}>Measurable Target (e.g. min, pages)</option>
          </select>
        </div>
        <div id="hf-measure-fields" class="field-row ${h.type === "measurable" ? "" : "hidden"}" style="${h.type === "measurable" ? "" : "display:none"}">
          <div class="field">
            <label>Daily Target</label>
            <input id="hf-target" class="input" type="number" min="1" step="any" value="${esc(h.target || 10)}" />
          </div>
          <div class="field">
            <label>Unit</label>
            <input id="hf-unit" class="input" type="text" maxlength="16" placeholder="min, pages, L" value="${esc(h.unit || "")}" />
          </div>
        </div>
        <div class="modal-footer">
          ${existing ? `<button type="button" class="btn-danger" style="margin-right:auto" id="hf-delete">Delete</button>` : ""}
          <button type="button" class="btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn-gold">Save</button>
        </div>
      </form>
    `);

    const sheet = document.querySelector(".modal-sheet");
    sheet.querySelectorAll("[data-pick-emoji]").forEach(btn => {
      btn.addEventListener("click", () => {
        sheet.querySelectorAll("[data-pick-emoji]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        sheet.querySelector("#hf-emoji").value = btn.dataset.pickEmoji;
      });
    });
    sheet.querySelectorAll("[data-pick-color]").forEach(btn => {
      btn.addEventListener("click", () => {
        sheet.querySelectorAll("[data-pick-color]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        sheet.querySelector("#hf-color").value = btn.dataset.pickColor;
      });
    });
    const typeSel = sheet.querySelector("#hf-type");
    typeSel.addEventListener("change", () => {
      sheet.querySelector("#hf-measure-fields").style.display = typeSel.value === "measurable" ? "grid" : "none";
    });
    if (existing) {
      sheet.querySelector("#hf-delete").addEventListener("click", () => {
        const now = Date.now();
        existing.deletedAt = now;
        existing.updatedAt = now;
        saveState();
        closeModal();
        render();
        showToast("Habit deleted");
      });
    }
    sheet.querySelector("#habit-form").addEventListener("submit", e => {
      e.preventDefault();
      const name = sheet.querySelector("#hf-name").value.trim();
      if (!name) return;
      const type = typeSel.value;
      const target = type === "measurable" ? Math.max(1, Number(sheet.querySelector("#hf-target").value) || 1) : 1;
      const unit = type === "measurable" ? sheet.querySelector("#hf-unit").value.trim() : "";
      const emoji = sheet.querySelector("#hf-emoji").value || "🔥";
      const color = sanitizeHexColor(sheet.querySelector("#hf-color").value, "#f5b942");
      const now = Date.now();
      if (existing) {
        Object.assign(existing, { name, emoji, color, type, target, unit, updatedAt: now });
      } else {
        state.habits.push({ id: uid("hab"), name, emoji, color, type, target, unit, checkins: {}, updatedAt: now, deletedAt: null });
      }
      saveState();
      closeModal();
      render();
      showToast(existing ? "Habit updated" : "Habit created");
    });
  }

  function openMeasureModal(habit, day) {
    const cur = habitValueOn(habit, day);
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${esc(habit.emoji)} ${esc(habit.name)}</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <p class="section-meta" style="margin:0 0 12px">${esc(formatPrettyDate(day))} · Goal: ${habit.target} ${esc(habit.unit)}</p>
      <form id="measure-form">
        <div class="field">
          <label>Value (${esc(habit.unit || "units")})</label>
          <input id="mf-val" class="input" type="number" min="0" step="any" value="${cur}" autofocus />
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
          <button type="button" class="btn-ghost btn-sm" data-quick-add="1">+1</button>
          <button type="button" class="btn-ghost btn-sm" data-quick-add="5">+5</button>
          <button type="button" class="btn-ghost btn-sm" data-quick-add="${habit.target}">Hit Goal (${habit.target})</button>
          <button type="button" class="btn-danger btn-sm" data-quick-set="0">Clear</button>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn-gold">Save</button>
        </div>
      </form>
    `);
    const sheet = document.querySelector(".modal-sheet");
    const inp = sheet.querySelector("#mf-val");
    sheet.querySelectorAll("[data-quick-add]").forEach(btn => {
      btn.addEventListener("click", () => {
        const inc = Number(btn.dataset.quickAdd);
        if (inc === Number(habit.target)) inp.value = String(habit.target);
        else inp.value = String((Number(inp.value) || 0) + inc);
      });
    });
    sheet.querySelector("[data-quick-set='0']").addEventListener("click", () => { inp.value = "0"; });
    sheet.querySelector("#measure-form").addEventListener("submit", e => {
      e.preventDefault();
      const val = Math.max(0, Number(inp.value) || 0);
      habit.checkins = habit.checkins || {};
      if (val <= 0) delete habit.checkins[day];
      else habit.checkins[day] = val;
      saveState(habit);
      closeModal();
      render();
    });
  }

  function openRoutineModal(routineId = null) {
    const existing = routineId ? state.routines.find(r => r.id === routineId && !r.deletedAt) : null;
    const r = existing || {
      name: "",
      emoji: "⏱️",
      color: "#f5b942",
      steps: [{ id: uid("st"), title: "Step 1", seconds: 120 }]
    };
    let steps = r.steps.map(s => ({ ...s }));

    function renderStepRows() {
      const box = document.querySelector("#rf-steps");
      if (!box) return;
      box.innerHTML = steps.map((s, idx) => `
        <div class="step-editor-row">
          <input class="input" style="height:36px" type="text" placeholder="Step name" value="${esc(s.title)}" data-step-title="${idx}" />
          <input class="input" style="height:36px" type="number" min="0" placeholder="Sec" value="${s.seconds}" data-step-sec="${idx}" title="Seconds (0 = untimed)" />
          <button type="button" class="btn-danger btn-sm" style="width:34px;padding:0" data-step-del="${idx}">✕</button>
        </div>`).join("");
      box.querySelectorAll("[data-step-title]").forEach(el => {
        el.addEventListener("input", () => { steps[Number(el.dataset.stepTitle)].title = el.value; });
      });
      box.querySelectorAll("[data-step-sec]").forEach(el => {
        el.addEventListener("input", () => { steps[Number(el.dataset.stepSec)].seconds = Math.max(0, Math.round(Number(el.value) || 0)); });
      });
      box.querySelectorAll("[data-step-del]").forEach(el => {
        el.addEventListener("click", () => {
          if (steps.length <= 1) return;
          steps.splice(Number(el.dataset.stepDel), 1);
          renderStepRows();
        });
      });
    }

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${existing ? "Edit Routine" : "New Timed Routine"}</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <form id="routine-form">
        <div class="field">
          <label>Routine Name</label>
          <input id="rf-name" class="input" type="text" required maxlength="40" placeholder="e.g. Evening Reset" value="${esc(r.name)}" />
        </div>
        <div class="field">
          <label>Icon</label>
          <div class="emoji-row">
            ${EMOJIS.map(em => `<button type="button" class="emoji-chip ${r.emoji === em ? "active" : ""}" data-pick-emoji="${em}">${em}</button>`).join("")}
          </div>
          <input id="rf-emoji" type="hidden" value="${esc(r.emoji)}" />
        </div>
        <div class="field">
          <label>Accent Color</label>
          <div class="swatch-row">
            ${COLORS.map(col => `<button type="button" class="swatch ${r.color === col ? "active" : ""}" style="background:${col}" data-pick-color="${col}"></button>`).join("")}
          </div>
          <input id="rf-color" type="hidden" value="${esc(r.color)}" />
        </div>
        <div class="field">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <label style="margin:0">Steps (Title &amp; Seconds)</label>
            <button type="button" class="btn-ghost btn-sm" id="rf-add-step">+ Step</button>
          </div>
          <div id="rf-steps"></div>
        </div>
        <div class="modal-footer">
          ${existing ? `<button type="button" class="btn-danger" style="margin-right:auto" id="rf-delete">Delete</button>` : ""}
          <button type="button" class="btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn-gold">Save</button>
        </div>
      </form>
    `);

    const sheet = document.querySelector(".modal-sheet");
    renderStepRows();
    sheet.querySelector("#rf-add-step").addEventListener("click", () => {
      steps.push({ id: uid("st"), title: `Step ${steps.length + 1}`, seconds: 60 });
      renderStepRows();
    });
    sheet.querySelectorAll("[data-pick-emoji]").forEach(btn => {
      btn.addEventListener("click", () => {
        sheet.querySelectorAll("[data-pick-emoji]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        sheet.querySelector("#rf-emoji").value = btn.dataset.pickEmoji;
      });
    });
    sheet.querySelectorAll("[data-pick-color]").forEach(btn => {
      btn.addEventListener("click", () => {
        sheet.querySelectorAll("[data-pick-color]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        sheet.querySelector("#rf-color").value = btn.dataset.pickColor;
      });
    });
    if (existing) {
      sheet.querySelector("#rf-delete").addEventListener("click", () => {
        const now = Date.now();
        existing.deletedAt = now;
        existing.updatedAt = now;
        saveState();
        closeModal();
        render();
        showToast("Routine deleted");
      });
    }
    sheet.querySelector("#routine-form").addEventListener("submit", e => {
      e.preventDefault();
      const name = sheet.querySelector("#rf-name").value.trim();
      const cleanedSteps = steps.map(s => ({ id: s.id || uid("st"), title: s.title.trim() || "Step", seconds: Math.max(0, Number(s.seconds) || 0) }));
      if (!name || cleanedSteps.length === 0) return;
      const emoji = sheet.querySelector("#rf-emoji").value || "⏱️";
      const color = sanitizeHexColor(sheet.querySelector("#rf-color").value, "#f5b942");
      const now = Date.now();
      if (existing) {
        Object.assign(existing, { name, emoji, color, steps: cleanedSteps, updatedAt: now });
      } else {
        state.routines.push({ id: uid("rtn"), name, emoji, color, steps: cleanedSteps, completions: {}, updatedAt: now, deletedAt: null });
      }
      saveState();
      closeModal();
      render();
      showToast(existing ? "Routine updated" : "Routine created");
    });
  }

  function openRoutinePlayer(routineId) {
    const routine = state.routines.find(r => r.id === routineId && !r.deletedAt);
    if (!routine || routine.steps.length === 0) return;

    player = {
      routine,
      idx: 0,
      remaining: Number(routine.steps[0].seconds) || 0,
      total: Number(routine.steps[0].seconds) || 0,
      running: false,
      interval: null
    };

    function finishRoutine() {
      if (player.interval) clearInterval(player.interval);
      player.running = false;
      routine.completions = routine.completions || {};
      routine.completions[dateKey()] = true;
      saveState(routine);
      playChime("finish");
      closeModal();
      render();
      showToast(`Completed "${routine.name}"! 🔥`);
    }

    function advanceStep(delta) {
      if (player.interval) clearInterval(player.interval);
      player.running = false;
      const next = player.idx + delta;
      if (next >= routine.steps.length) {
        finishRoutine();
        return;
      }
      if (next < 0) return;
      player.idx = next;
      player.total = Number(routine.steps[next].seconds) || 0;
      player.remaining = player.total;
      drawPlayer();
    }

    function toggleRun() {
      if (player.total === 0) {
        advanceStep(1);
        return;
      }
      if (player.running) {
        clearInterval(player.interval);
        player.interval = null;
        player.running = false;
      } else {
        player.running = true;
        player.interval = setInterval(() => {
          player.remaining -= 1;
          if (player.remaining <= 0) {
            player.remaining = 0;
            playChime("step");
            advanceStep(1);
          } else {
            drawPlayer();
          }
        }, 1000);
      }
      drawPlayer();
    }

    function drawPlayer() {
      const step = routine.steps[player.idx];
      const pct = player.total > 0 ? Math.round(((player.total - player.remaining) / player.total) * 100) : 100;
      openModal(`
        <div class="modal-head">
          <h3 class="modal-title">${esc(routine.emoji)} ${esc(routine.name)}</h3>
          <button type="button" class="icon-btn" data-action="close-modal">✕</button>
        </div>
        <div class="player-center">
          <div class="player-step-meta">Step ${player.idx + 1} of ${routine.steps.length}</div>
          <h2 class="player-step-title">${esc(step.title)}</h2>
          <div class="ring-wrap ring-wrap--lg">
            ${ringSvg(pct, 158, 12)}
            <div class="ring-value">
              <span class="player-time">${player.total > 0 ? formatClock(player.remaining) : "✓"}</span>
              <span class="ring-label">${player.total > 0 ? (player.running ? "Running" : "Paused") : "Untimed"}</span>
            </div>
          </div>
          <div class="player-controls">
            ${player.idx > 0 ? `<button type="button" class="btn-ghost" id="pl-prev">← Back</button>` : ""}
            <button type="button" class="btn-gold" id="pl-toggle" style="min-width:128px">
              ${player.total === 0 ? "Complete Step" : (player.running ? "⏸ Pause" : "▶ Start")}
            </button>
            ${player.total > 0 ? `<button type="button" class="btn-ghost" id="pl-plus">+30s</button>` : ""}
            <button type="button" class="btn-ghost" id="pl-next">${player.idx === routine.steps.length - 1 ? "Finish ✓" : "Next →"}</button>
          </div>
        </div>
      `);
      const sheet = document.querySelector(".modal-sheet");
      sheet.querySelector("#pl-toggle").addEventListener("click", toggleRun);
      sheet.querySelector("#pl-next").addEventListener("click", () => advanceStep(1));
      const prevBtn = sheet.querySelector("#pl-prev");
      if (prevBtn) prevBtn.addEventListener("click", () => advanceStep(-1));
      const plusBtn = sheet.querySelector("#pl-plus");
      if (plusBtn) {
        plusBtn.addEventListener("click", () => {
          player.remaining += 30;
          player.total += 30;
          drawPlayer();
        });
      }
    }

    drawPlayer();
  }

  function syncBadgeMeta(info) {
    if (!info || !info.signedIn) {
      return info?.status === "offline"
        ? { label: "Offline", cls: "sync-badge--offline" }
        : { label: "Local Only", cls: "sync-badge--idle" };
    }
    if (info.status === "syncing") return { label: "Syncing...", cls: "sync-badge--syncing" };
    if (info.status === "synced") return { label: "Synced", cls: "sync-badge--synced" };
    if (info.status === "offline") return { label: "Offline", cls: "sync-badge--offline" };
    if (info.status === "error") return { label: "Error", cls: "sync-badge--error" };
    return { label: "Connected", cls: "sync-badge--syncing" };
  }

  function updateSyncStatusUI(info) {
    const pill = document.getElementById("sync-status-pill");
    if (pill) {
      pill.classList.remove("is-synced", "is-error");
      if (!info || !info.signedIn) {
        if (info?.status === "offline") {
          pill.textContent = "Offline";
          pill.title = "Offline — local on-device storage";
        } else {
          pill.textContent = "Sign in";
          pill.title = "Sign in for Cloud Sync";
        }
      } else if (info.status === "syncing") {
        pill.textContent = "Syncing";
        pill.title = "Syncing with Supabase";
      } else if (info.status === "synced") {
        pill.textContent = "Synced";
        pill.classList.add("is-synced");
        pill.title = `Cloud synced (${window.ColdStartCloud?.formatRelativeTime(info.lastSyncedAt) || "Just now"})`;
      } else if (info.status === "error") {
        pill.textContent = "Sync error";
        pill.classList.add("is-error");
        pill.title = info.errorMessage || "Cloud sync error";
      } else if (info.status === "offline") {
        pill.textContent = "Offline";
        pill.title = "Offline — changes saved locally and will sync when online";
      } else {
        pill.textContent = "Cloud";
        pill.title = "Connected to Supabase Cloud Sync";
      }
    }

    const badge = document.getElementById("cs-live-badge");
    if (badge) {
      const meta = syncBadgeMeta(info);
      badge.className = `sync-badge ${meta.cls}`;
      badge.textContent = meta.label;
    }

    const lastEl = document.getElementById("cs-last-synced");
    if (lastEl && window.ColdStartCloud) {
      lastEl.textContent = `Last synced: ${window.ColdStartCloud.formatRelativeTime(info?.lastSyncedAt)}`;
    }

    const errEl = document.getElementById("cs-sync-error");
    if (errEl) {
      if (info?.status === "error" && info.errorMessage) {
        errEl.textContent = info.errorMessage;
        errEl.classList.remove("hidden");
      } else {
        errEl.textContent = "";
        errEl.classList.add("hidden");
      }
    }

    const syncBtn = document.getElementById("cs-sync-now");
    if (syncBtn) {
      syncBtn.disabled = info?.status === "syncing";
      syncBtn.textContent = info?.status === "syncing" ? "Syncing..." : "Sync Now";
    }
  }

  let landingVisible = false;
  let authReturnTarget = "app";

  function isNativeOrStandalone() {
    if (location.protocol === "file:") return true;
    if (window.ColdStartBridge) return true;
    if (window.webkit?.messageHandlers?.ColdStartIOS) return true;
    if (window.matchMedia?.("(display-mode: standalone)")?.matches) return true;
    if (window.navigator?.standalone === true) return true;
    return false;
  }

  function showLandingView() {
    const landing = document.getElementById("landing-view");
    if (!landing) return;
    closeModal();
    closeAuthScreen();
    landing.classList.remove("hidden");
    landing.scrollTop = 0;
    landingVisible = true;
  }

  function enterWebApp({ triggerOnboarding = true } = {}) {
    const landing = document.getElementById("landing-view");
    if (landing) landing.classList.add("hidden");
    landingVisible = false;
    render();
    if (triggerOnboarding && !state.settings.onboardingDone && currentTab === "today") {
      openQuickStartGuide(0);
    }
  }

  function closeAuthScreen() {
    const root = document.getElementById("auth-root");
    if (!root) return;
    root.classList.add("hidden");
    root.innerHTML = "";
  }

  function openAuthScreen(initialMode = "signin", opts = {}) {
    const root = document.getElementById("auth-root");
    const cloud = window.ColdStartCloud;
    if (!root || !cloud) return;

    authReturnTarget = opts?.returnTo === "landing" || (opts?.returnTo !== "app" && landingVisible)
      ? "landing"
      : "app";

    let mode = ["signin", "signup", "forgot", "recovery"].includes(initialMode) ? initialMode : "signin";
    let draftEmail = "";

    function drawAuthScreen() {
      const isSignup = mode === "signup";
      const isForgot = mode === "forgot";
      const isRecovery = mode === "recovery";
      const showGoogleSlot = mode === "signin" || mode === "signup";
      const showTabs = mode === "signin" || mode === "signup";
      const backLabel = authReturnTarget === "landing" ? "← Back to home" : "← Back to app";

      const title = isSignup
        ? "Create your account"
        : isForgot
          ? "Reset your password"
          : isRecovery
            ? "Set a new password"
            : "Sign in to ColdStarter";

      const subtitle = isSignup
        ? "Instant zero-email sign up — sync starts immediately."
        : isForgot
          ? "Enter your email to receive a password reset link."
          : isRecovery
            ? "Choose a new password for your ColdStarter account."
            : "Sync your habits, timers, and journal across devices.";

      const submitLabel = isSignup
        ? "Create account"
        : isForgot
          ? "Send reset link"
          : isRecovery
            ? "Update password"
            : "Sign in";

      root.innerHTML = `
        <div class="auth-topbar">
          <button type="button" class="auth-back-btn" id="auth-back">${backLabel}</button>
        </div>
        <div class="auth-center">
          <div class="auth-card">
            <img src="./icon-192.png" alt="ColdStarter" class="auth-logo" />
            <h2 class="auth-title">${title}</h2>
            <p class="auth-subtitle">${subtitle}</p>

            ${showTabs ? `
              <div class="auth-tabs" role="tablist" aria-label="Authentication mode">
                <button type="button" class="auth-tab-btn ${mode === "signin" ? "active" : ""}" id="auth-tab-signin" role="tab" aria-selected="${mode === "signin"}">Sign in</button>
                <button type="button" class="auth-tab-btn ${mode === "signup" ? "active" : ""}" id="auth-tab-signup" role="tab" aria-selected="${mode === "signup"}">Create account</button>
              </div>
            ` : ""}

            ${showGoogleSlot ? `
              <div id="auth-google-section" class="auth-google-section hidden">
                <button type="button" class="auth-google-btn" id="auth-google-btn">
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z"/>
                    <path fill="#4285F4" d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.3-2.56c-.9.61-2.06.98-3.32.98-2.55 0-4.72-1.72-5.49-4.04l-3.4 2.63C4.76 19.77 8.12 22 12 22z"/>
                    <path fill="#FBBC05" d="M6.51 13.96A5.99 5.99 0 0 1 6.2 12c0-.68.12-1.34.31-1.96L3.11 7.41A9.96 9.96 0 0 0 2 12c0 1.61.39 3.13 1.11 4.59l3.4-2.63z"/>
                    <path fill="#34A853" d="M12 6c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2 8.12 2 4.76 4.23 3.11 7.41l3.4 2.63C7.28 7.72 9.45 6 12 6z"/>
                  </svg>
                  <span>Continue with Google</span>
                </button>
                <div class="auth-divider"><span>or continue with email</span></div>
              </div>
            ` : ""}

            <form id="auth-form" class="auth-form" novalidate>
              ${!isRecovery ? `
                <div class="auth-field">
                  <label for="auth-email">Email</label>
                  <input id="auth-email" class="auth-input" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" value="${esc(draftEmail)}" required />
                </div>
              ` : ""}

              ${!isForgot ? `
                <div class="auth-field">
                  <label for="auth-password">${isRecovery ? "New Password" : "Password"}</label>
                  <div class="auth-pass-wrap">
                    <input id="auth-password" class="auth-input" type="password" autocomplete="${isSignup || isRecovery ? "new-password" : "current-password"}" placeholder="${isSignup || isRecovery ? "At least 6 characters" : "Your password"}" ${isSignup || isRecovery ? 'minlength="6"' : ""} required />
                    <button type="button" class="auth-pass-toggle" id="auth-pass-toggle" aria-label="Show password">Show</button>
                  </div>
                </div>
              ` : ""}

              <button type="submit" class="auth-submit-btn" id="auth-submit">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2.5"></rect>
                  <path d="M3 7l9 6 9-6"></path>
                </svg>
                <span id="auth-submit-label">${submitLabel}</span>
              </button>
            </form>

            <div id="auth-msg" class="sync-msg hidden" role="status" aria-live="polite"></div>

            <div class="auth-links">
              ${mode === "signin" ? `<button type="button" class="auth-link-btn" id="auth-go-forgot">Forgot your password?</button>` : ""}
              ${mode === "forgot" ? `<button type="button" class="auth-link-btn" id="auth-go-signin">Back to sign in</button>` : ""}
              ${mode === "recovery" ? `<button type="button" class="auth-link-btn" id="auth-go-back">Cancel and return to app</button>` : ""}
              <div class="auth-footnote">Offline-first: your local data merges safely when you sign in.</div>
            </div>
          </div>
        </div>
      `;

      const msgEl = root.querySelector("#auth-msg");
      const emailInp = root.querySelector("#auth-email");
      const passInp = root.querySelector("#auth-password");
      const passToggle = root.querySelector("#auth-pass-toggle");
      const submitBtn = root.querySelector("#auth-submit");
      const submitLabelEl = root.querySelector("#auth-submit-label");

      function showMsg(text, kind = "info") {
        if (!msgEl) return;
        msgEl.textContent = text;
        msgEl.className = `sync-msg ${kind === "error" ? "sync-msg--error" : kind === "ok" ? "sync-msg--ok" : ""}`;
      }

      function switchMode(nextMode) {
        if (mode === nextMode) return;
        if (emailInp) draftEmail = emailInp.value.trim();
        mode = nextMode;
        drawAuthScreen();
      }

      root.querySelector("#auth-back").addEventListener("click", closeAuthScreen);
      const cancelBackBtn = root.querySelector("#auth-go-back");
      if (cancelBackBtn) cancelBackBtn.addEventListener("click", closeAuthScreen);

      const tabSignin = root.querySelector("#auth-tab-signin");
      if (tabSignin) tabSignin.addEventListener("click", () => switchMode("signin"));
      const tabSignup = root.querySelector("#auth-tab-signup");
      if (tabSignup) tabSignup.addEventListener("click", () => switchMode("signup"));

      if (passToggle && passInp) {
        passToggle.addEventListener("click", () => {
          const nextVisible = passInp.type === "password";
          passInp.type = nextVisible ? "text" : "password";
          passToggle.textContent = nextVisible ? "Hide" : "Show";
          passToggle.setAttribute("aria-label", nextVisible ? "Hide password" : "Show password");
        });
      }

      const goForgot = root.querySelector("#auth-go-forgot");
      if (goForgot) goForgot.addEventListener("click", () => switchMode("forgot"));

      const goSignin = root.querySelector("#auth-go-signin");
      if (goSignin) goSignin.addEventListener("click", () => switchMode("signin"));

      const googleSection = root.querySelector("#auth-google-section");
      const googleBtn = root.querySelector("#auth-google-btn");
      if (googleSection && googleBtn && location.protocol.startsWith("http")) {
        cloud.checkAuthProviders()
          .then(providers => {
            if (providers?.google && !root.classList.contains("hidden")) {
              googleSection.classList.remove("hidden");
            }
          })
          .catch(() => {});

        googleBtn.addEventListener("click", () => {
          try {
            cloud.signInWithGoogle();
          } catch (err) {
            showMsg(err?.message || "Google sign-in is unavailable.", "error");
          }
        });
      }

      root.querySelector("#auth-form").addEventListener("submit", async e => {
        e.preventDefault();
        const email = emailInp ? emailInp.value.trim() : "";
        const password = passInp ? passInp.value : "";

        submitBtn.disabled = true;
        submitLabelEl.textContent = isSignup
          ? "Creating account..."
          : isForgot
            ? "Sending..."
            : isRecovery
              ? "Updating..."
              : "Signing in...";

        try {
          if (mode === "signin") {
            await cloud.signInWithPassword(email, password);
            closeAuthScreen();
            enterWebApp({ triggerOnboarding: false });
            showToast("Signed in — syncing your data ✓");
          } else if (mode === "signup") {
            const res = await cloud.signUpWithPassword(email, password);
            if (res.session) {
              closeAuthScreen();
              enterWebApp({ triggerOnboarding: false });
              showToast("Account created — Cloud Sync active ✓");
            } else if (res.needsEmailConfirmation) {
              showMsg(
                res.alreadyRegistered
                  ? "An account with this email already exists. Try signing in instead."
                  : "Account created! Check your inbox to confirm, or turn off 'Confirm email' in Supabase Dashboard -> Auth -> Sign In / Providers -> Email for instant zero-email signup.",
                res.alreadyRegistered ? "error" : "ok"
              );
              submitBtn.disabled = false;
              submitLabelEl.textContent = submitLabel;
            }
          } else if (mode === "forgot") {
            await cloud.resetPassword(email);
            showMsg("Password reset email sent! Check your inbox.", "ok");
            submitBtn.disabled = false;
            submitLabelEl.textContent = submitLabel;
          } else if (mode === "recovery") {
            await cloud.updatePassword(password);
            closeAuthScreen();
            enterWebApp({ triggerOnboarding: false });
            showToast("Password updated ✓");
          }
        } catch (err) {
          showMsg(err?.message || "Authentication failed.", "error");
          submitBtn.disabled = false;
          submitLabelEl.textContent = submitLabel;
        }
      });

      if (emailInp && !draftEmail) {
        setTimeout(() => emailInp.focus(), 40);
      } else if (passInp) {
        setTimeout(() => passInp.focus(), 40);
      }
    }

    root.classList.remove("hidden");
    drawAuthScreen();
  }

  function renderCloudSyncSection(container) {
    const cloud = window.ColdStartCloud;
    if (!cloud || !container) return;

    const info = cloud.getStatus();
    const badge = syncBadgeMeta(info);

    if (info.signedIn && info.user) {
      container.innerHTML = `
        <section class="sync-card" aria-label="Cloud Sync">
          <div class="sync-card-head">
            <h4 class="sync-card-title">Cloud Sync (Supabase)</h4>
            <span id="cs-live-badge" class="sync-badge ${badge.cls}">${esc(badge.label)}</span>
          </div>
          <div class="sync-user-box">
            <div class="sync-user-email">${esc(info.user.email || info.user.id)}</div>
            <div id="cs-last-synced" class="sync-meta">Last synced: ${esc(cloud.formatRelativeTime(info.lastSyncedAt))}</div>
          </div>
          <div id="cs-sync-error" class="sync-msg sync-msg--error ${info.status === "error" && info.errorMessage ? "" : "hidden"}">${esc(info.errorMessage || "")}</div>
          <div class="sync-row" style="margin-top:10px">
            <button type="button" class="btn-gold btn-sm" id="cs-sync-now" style="flex:1" ${info.status === "syncing" ? "disabled" : ""}>
              ${info.status === "syncing" ? "Syncing..." : "Sync Now"}
            </button>
            <button type="button" class="btn-danger btn-sm" id="cs-sign-out">Sign Out</button>
          </div>
        </section>
      `;

      container.querySelector("#cs-sync-now").addEventListener("click", async () => {
        const res = await cloud.syncNow();
        if (res.ok) {
          render();
          showToast("Cloud sync complete ✓");
        } else if (res.offline) {
          showToast("Offline — will sync when connected");
        } else if (res.error) {
          showToast(res.error);
        }
      });

      container.querySelector("#cs-sign-out").addEventListener("click", async () => {
        await cloud.signOut();
        renderCloudSyncSection(container);
        showToast("Signed out (local data kept)");
      });
      return;
    }

    container.innerHTML = `
      <section class="sync-card" aria-label="Cloud Sync">
        <div class="sync-card-head">
          <h4 class="sync-card-title">Cloud Sync</h4>
          <span id="cs-live-badge" class="sync-badge ${badge.cls}">${esc(badge.label)}</span>
        </div>

        <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-sec);line-height:1.45">
          Sign in or create a free account to sync your habits, Pomodoro timers, and journal across Web, Android, and iOS.
        </p>

        <div class="sync-row">
          <button type="button" class="btn-gold btn-sm" id="cs-open-signin" style="flex:1;height:38px">Sign in</button>
          <button type="button" class="btn-ghost btn-sm" id="cs-open-signup" style="flex:1;height:38px">Create Account</button>
        </div>
      </section>
    `;

    container.querySelector("#cs-open-signin").addEventListener("click", () => {
      closeModal();
      openAuthScreen("signin");
    });

    container.querySelector("#cs-open-signup").addEventListener("click", () => {
      closeModal();
      openAuthScreen("signup");
    });
  }

  let quickStartModalActive = false;

  function markOnboardingDone() {
    if (!state.settings.onboardingDone) {
      state.settings.onboardingDone = true;
      saveState(state.settings);
    }
  }

  function openQuickStartGuide(startStep = 0) {
    let step = Math.max(0, Math.min(3, Number(startStep) || 0));
    let draftName = state.settings.name === "Friend" ? "" : (state.settings.name || "");
    quickStartModalActive = true;

    const slides = [
      {
        icon: "⚡",
        tag: "Step 1 of 4 · Welcome",
        heading: "Build momentum in 60 seconds a day",
        copy: "ColdStarter brings your daily habits, to-dos, timed routines, Pomodoro focus, and micro-journal into one fast, 100% offline-first workspace.",
        body: () => `
          <div class="field" style="text-align:left;margin-bottom:10px">
            <label for="qs-name-input">What should we call you? (Optional)</label>
            <input id="qs-name-input" class="input" type="text" maxlength="24" placeholder="e.g. Alex" value="${esc(draftName)}" />
          </div>
          <div class="qs-feature-list" style="margin-bottom:6px">
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">🔒</span>
              <div>
                <div class="qs-feature-title">Private &amp; Local by Default</div>
                <div class="qs-feature-desc">Your data stays on your device with zero account required.</div>
              </div>
            </div>
          </div>
        `
      },
      {
        icon: "🔥",
        tag: "Step 2 of 4 · Daily Momentum",
        heading: "Track Habits, Routines & Journal",
        copy: "Tap today's square on any habit to log a Yes/No check-in or measurable goal. Your Momentum Score blends daily action with 7-day consistency.",
        body: () => `
          <div class="qs-feature-list">
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">🎯</span>
              <div>
                <div class="qs-feature-title">Daily Habits (55% of Score)</div>
                <div class="qs-feature-desc">Tap any day in the 7-day grid to check in or log minutes, cups, or pages.</div>
              </div>
            </div>
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">⏱️</span>
              <div>
                <div class="qs-feature-title">Timed Routines (25% of Score)</div>
                <div class="qs-feature-desc">Run step-by-step morning or wind-down timers with offline chimes.</div>
              </div>
            </div>
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">✍️</span>
              <div>
                <div class="qs-feature-title">30-Second Micro-Journal (20% of Score)</div>
                <div class="qs-feature-desc">Pick a mood and jot down one win or focus for tomorrow.</div>
              </div>
            </div>
          </div>
        `
      },
      {
        icon: "🍅",
        tag: "Step 3 of 4 · Focus & Reminders",
        heading: "Stay consistent with Pomodoro Reminders",
        copy: "Open the Routines tab to switch between Pomodoro Focus and Timed Routines. Customize durations and schedule task-specific phone alerts.",
        body: () => `
          <div class="qs-feature-list">
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">🔄</span>
              <div>
                <div class="qs-feature-title">Customizable 4-Session Cycles</div>
                <div class="qs-feature-desc">Defaults to 25m Focus / 5m Short Break / 15m Long Break after 4 sessions — adjust 1–120 min anytime.</div>
              </div>
            </div>
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">🔔</span>
              <div>
                <div class="qs-feature-title">Task-Specific Phone Alerts</div>
                <div class="qs-feature-desc">Schedule "Read · 15m" at 8:00 PM — tap the notification or "Start Now" to jump straight into that session.</div>
              </div>
            </div>
          </div>
        `
      },
      {
        icon: "☁️",
        tag: "Step 4 of 4 · Sync & Backup",
        heading: "Keep Android & Web in Sync",
        copy: "ColdStarter works completely offline on your phone and browser, and includes safe merge-based sync whenever you're ready.",
        body: () => `
          <div class="qs-feature-list">
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">🔁</span>
              <div>
                <div class="qs-feature-title">Optional Cloud Sync</div>
                <div class="qs-feature-desc">Open Settings (⚙️) → Cloud Sync to sign in and automatically merge edits across devices without losing offline logs.</div>
              </div>
            </div>
            <div class="qs-feature-item">
              <span class="qs-feature-emoji">📦</span>
              <div>
                <div class="qs-feature-title">Local JSON Backup (Merge or Overwrite)</div>
                <div class="qs-feature-desc">Export or import Schema v2 JSON snapshots anytime — completely offline.</div>
              </div>
            </div>
          </div>
        `
      }
    ];

    function finishGuide(openTab = null) {
      const cleaned = draftName.trim();
      if (cleaned) {
        state.settings.name = cleaned;
      }
      state.settings.onboardingDone = true;
      quickStartModalActive = false;
      saveState(state.settings);
      closeModal();
      if (openTab === "pomodoro") {
        currentTab = "routines";
        routinesSubTab = "pomodoro";
      }
      render();
      showToast(cleaned ? `Welcome, ${cleaned}! ⚡` : "You're all set! ⚡");
    }

    function drawSlide() {
      const s = slides[step];
      const dots = slides.map((_, idx) => `<span class="qs-dot ${idx === step ? "active" : ""}"></span>`).join("");
      openModal(`
        <div class="modal-head" style="margin-bottom:6px">
          <span class="qs-modal-step-tag">${esc(s.tag)}</span>
          <button type="button" class="icon-btn" style="width:32px;height:32px;border-radius:10px" id="qs-skip-top" aria-label="Close Quick Start">✕</button>
        </div>
        <div class="qs-modal-hero">
          <div class="qs-modal-icon" aria-hidden="true">${s.icon}</div>
          <h3 class="qs-modal-heading">${esc(s.heading)}</h3>
          <p class="qs-modal-copy">${esc(s.copy)}</p>
          ${s.body()}
        </div>
        <div class="qs-dots" aria-hidden="true">${dots}</div>
        <div class="modal-footer" style="margin-top:8px">
          ${step === 0
            ? `<button type="button" class="btn-ghost" style="margin-right:auto" id="qs-skip-btn">Skip</button>`
            : `<button type="button" class="btn-ghost" style="margin-right:auto" id="qs-prev-btn">← Back</button>`}
          ${step < slides.length - 1
            ? `<button type="button" class="btn-gold" id="qs-next-btn">Next →</button>`
            : `<button type="button" class="btn-gold" id="qs-done-btn">Start Using ColdStarter ✓</button>`}
        </div>
      `);

      const sheet = document.querySelector(".modal-sheet");
      if (!sheet) return;
      const nameInput = sheet.querySelector("#qs-name-input");
      if (nameInput) {
        nameInput.addEventListener("input", () => {
          draftName = nameInput.value;
        });
      }

      const closeSkip = () => {
        quickStartModalActive = false;
        markOnboardingDone();
        closeModal();
        render();
      };
      sheet.querySelector("#qs-skip-top")?.addEventListener("click", closeSkip);
      sheet.querySelector("#qs-skip-btn")?.addEventListener("click", closeSkip);
      sheet.querySelector("#qs-prev-btn")?.addEventListener("click", () => {
        step = Math.max(0, step - 1);
        drawSlide();
      });
      sheet.querySelector("#qs-next-btn")?.addEventListener("click", () => {
        step = Math.min(slides.length - 1, step + 1);
        drawSlide();
      });
      sheet.querySelector("#qs-done-btn")?.addEventListener("click", () => finishGuide());
    }

    drawSlide();
  }

  function openIosInstallModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">📲 Install ColdStarter on iPhone</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <p class="section-meta" style="margin:0 0 12px;line-height:1.45">
        Install ColdStarter as a full-screen, offline-ready iOS app directly from Safari — no App Store required:
      </p>
      <div class="qs-feature-list">
        <div class="qs-feature-item">
          <span class="qs-feature-emoji">1️⃣</span>
          <div>
            <div class="qs-feature-title">Tap the Share button in Safari</div>
            <div class="qs-feature-desc">Look for the square-with-up-arrow icon (⎋) at the bottom bar of Safari.</div>
          </div>
        </div>
        <div class="qs-feature-item">
          <span class="qs-feature-emoji">2️⃣</span>
          <div>
            <div class="qs-feature-title">Tap "Add to Home Screen"</div>
            <div class="qs-feature-desc">Scroll down the share sheet and select <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</div>
          </div>
        </div>
        <div class="qs-feature-item">
          <span class="qs-feature-emoji">3️⃣</span>
          <div>
            <div class="qs-feature-title">Launch from your Home Screen</div>
            <div class="qs-feature-desc">Runs full-screen in AMOLED black with offline support, iOS 16.4+ notifications, and Supabase Cloud Sync.</div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn-gold" data-action="close-modal">Got it ✓</button>
      </div>
    `);
  }

  function openSettingsModal() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Settings &amp; Sync</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <div class="field">
        <label>Your Name (shown in greeting)</label>
        <input id="sf-name" class="input" type="text" maxlength="24" value="${esc(state.settings.name || "")}" placeholder="Friend" />
      </div>
      <div class="field" style="display:flex;align-items:center;justify-content:space-between;padding:8px 0">
        <label style="margin:0">Routine timer chimes</label>
        <input id="sf-sound" type="checkbox" ${state.settings.soundEnabled ? "checked" : ""} style="width:20px;height:20px;accent-color:var(--gold)" />
      </div>
      <div class="field" style="display:flex;gap:8px;margin:4px 0 10px">
        <button type="button" class="btn-ghost btn-sm" id="sf-quickstart" style="flex:1">📖 Quick Start Guide</button>
        ${!window.ColdStartBridge && location.protocol.startsWith("http")
          ? (isIosDevice() && !isStandalonePwa()
              ? `<button type="button" class="btn-ghost btn-sm" id="sf-ios-install" style="flex:1">📲 Install on iPhone</button>`
              : `<a class="btn-ghost btn-sm" id="sf-download-apk" href="./ColdStarter.apk" download="ColdStarter.apk" style="flex:1;text-decoration:none">📱 Android APK</a>`)
          : ""}
      </div>
      <div id="sf-cloud-sync-slot"></div>
      <div class="field" style="margin-top:12px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <label style="margin:0">Local Backup JSON (Schema v2)</label>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn-ghost btn-sm" id="sf-load-file">Load .json</button>
            <button type="button" class="btn-ghost btn-sm" id="sf-download">Save .json</button>
          </div>
        </div>
        <input id="sf-file" type="file" accept=".json,application/json" style="display:none" />
        <textarea id="sf-backup" class="textarea" style="font-family:monospace;font-size:11px;min-height:92px" placeholder="Tap Export to generate JSON, or paste/load a backup file and choose Merge or Overwrite."></textarea>
        <div style="display:flex;gap:8px;margin-top:8px">
          <button type="button" class="btn-ghost btn-sm" id="sf-export" style="flex:1">Export JSON</button>
          <button type="button" class="btn-gold btn-sm" id="sf-import-merge" style="flex:1">Merge</button>
          <button type="button" class="btn-danger btn-sm" id="sf-import-overwrite" style="flex:1">Overwrite</button>
        </div>
      </div>
      <a href="https://ko-fi.com/livebilly" target="_blank" rel="noopener noreferrer" class="sf-support-link">
        <span class="sf-support-link-left">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 8h1a4 4 0 0 1 0 8h-1"></path>
            <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path>
            <line x1="6" y1="1" x2="6" y2="4"></line>
            <line x1="10" y1="1" x2="10" y2="4"></line>
            <line x1="14" y1="1" x2="14" y2="4"></line>
          </svg>
          <span>Support ColdStarter</span>
        </span>
        <span class="sf-support-link-meta">Ko-fi ↗</span>
      </a>
      <div class="modal-footer">
        <button type="button" class="btn-danger" style="margin-right:auto" id="sf-reset">Reset All</button>
        <button type="button" class="btn-gold" id="sf-save">Save</button>
      </div>
    `);

    const sheet = document.querySelector(".modal-sheet");
    const backupArea = sheet.querySelector("#sf-backup");
    const fileInput = sheet.querySelector("#sf-file");
    renderCloudSyncSection(sheet.querySelector("#sf-cloud-sync-slot"));
    sheet.querySelector("#sf-quickstart")?.addEventListener("click", () => openQuickStartGuide(0));
    sheet.querySelector("#sf-ios-install")?.addEventListener("click", openIosInstallModal);

    function parseBackupInput() {
      const text = backupArea.value.trim();
      if (!text) throw new Error("Empty backup");
      if (text.length > 2000000) throw new Error("Backup too large");
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.habits)) {
        throw new Error("Invalid backup");
      }
      return parsed;
    }

    sheet.querySelector("#sf-export").addEventListener("click", () => {
      const json = JSON.stringify(state, null, 2);
      backupArea.value = json;
      backupArea.select();
      try { navigator.clipboard?.writeText(json); } catch (_) {}
      showToast("Backup JSON ready");
    });

    sheet.querySelector("#sf-download").addEventListener("click", () => {
      const json = JSON.stringify(state, null, 2);
      backupArea.value = json;
      try {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `coldstarter-backup-${dateKey()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("Backup file saved ✓");
      } catch (_) {
        showToast("Backup JSON ready in box");
      }
    });

    sheet.querySelector("#sf-load-file").addEventListener("click", () => {
      fileInput.value = "";
      fileInput.click();
    });

    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        backupArea.value = String(reader.result || "");
        showToast("File loaded — choose Merge or Overwrite");
      };
      reader.onerror = () => showToast("Could not read file");
      reader.readAsText(file);
    });

    sheet.querySelector("#sf-import-merge").addEventListener("click", () => {
      try {
        const parsed = parseBackupInput();
        state = mergeStates(state, parsed);
        saveState();
        closeModal();
        render();
        showToast("Backup merged ✓");
      } catch (_) {
        showToast("Invalid JSON backup");
      }
    });

    sheet.querySelector("#sf-import-overwrite").addEventListener("click", () => {
      try {
        const parsed = parseBackupInput();
        state = migrateState(parsed, Date.now());
        saveState();
        closeModal();
        render();
        showToast("Backup overwritten ✓");
      } catch (_) {
        showToast("Invalid JSON backup");
      }
    });

    let resetArmed = false;
    sheet.querySelector("#sf-reset").addEventListener("click", e => {
      if (!resetArmed) {
        resetArmed = true;
        e.target.textContent = "Tap again to confirm";
        return;
      }
      state = createDefaultState();
      saveState();
      closeModal();
      render();
      showToast("Data reset");
    });

    sheet.querySelector("#sf-save").addEventListener("click", () => {
      state.settings.name = sheet.querySelector("#sf-name").value.trim() || "Friend";
      state.settings.soundEnabled = sheet.querySelector("#sf-sound").checked;
      saveState(state.settings);
      closeModal();
      render();
      showToast("Settings saved");
    });
  }

  /* -------------------- Event Binding -------------------- */
  function bindViewEvents() {
    const main = document.getElementById("main-content");

    main.querySelectorAll("[data-action='go-tab']").forEach(el => {
      el.addEventListener("click", () => {
        currentTab = el.dataset.tab;
        render();
      });
    });

    // Quick Start Checklist actions
    main.querySelectorAll("[data-action='qs-open-guide']").forEach(el => {
      el.addEventListener("click", () => openQuickStartGuide(0));
    });
    main.querySelectorAll("[data-action='qs-open-pomodoro']").forEach(el => {
      el.addEventListener("click", () => {
        currentTab = "routines";
        routinesSubTab = "pomodoro";
        render();
      });
    });
    main.querySelectorAll("[data-action='qs-focus-habits']").forEach(el => {
      el.addEventListener("click", () => {
        document.getElementById("today-habits-head")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    main.querySelectorAll("[data-action='qs-dismiss']").forEach(el => {
      el.addEventListener("click", () => {
        state.settings.quickStartDismissed = true;
        saveState(state.settings);
        render();
        showToast("Quick Start hidden — reopen anytime in Settings");
      });
    });

    // Habits
    main.querySelectorAll("[data-action='add-habit']").forEach(el => {
      el.addEventListener("click", () => openHabitModal(null));
    });
    main.querySelectorAll("[data-action='edit-habit']").forEach(el => {
      el.addEventListener("click", () => openHabitModal(el.dataset.id));
    });
    main.querySelectorAll("[data-action='toggle-checkin']").forEach(el => {
      el.addEventListener("click", () => {
        const h = state.habits.find(x => x.id === el.dataset.id && !x.deletedAt);
        const day = el.dataset.day;
        if (!h) return;
        if (h.type === "measurable") {
          openMeasureModal(h, day);
          return;
        }
        h.checkins = h.checkins || {};
        if (h.checkins[day]) delete h.checkins[day];
        else h.checkins[day] = 1;
        saveState(h);
        render();
      });
    });

    // To-Dos
    const todoForm = main.querySelector("#todo-add-form");
    if (todoForm) {
      const input = main.querySelector("#todo-input");
      const backdrop = main.querySelector("#todo-input-backdrop");
      const previewBar = main.querySelector("#smart-preview-bar");
      const dueInput = main.querySelector("#todo-due-input");
      const starBtn = main.querySelector("#todo-star-toggle");

      const syncStarBtnUI = () => {
        if (!starBtn) return;
        starBtn.dataset.starred = todoDraft.starred ? "1" : "0";
        starBtn.innerHTML = `${todoDraft.starred ? iconSvg("starSolid") : iconSvg("starOutline")}<span>Priority</span>`;
        starBtn.classList.toggle("is-starred", Boolean(todoDraft.starred));
      };

      const syncBackdropScroll = () => {
        if (!input || !backdrop) return;
        backdrop.scrollLeft = input.scrollLeft;
      };

      const updateSmartUI = () => {
        const rawText = input ? input.value : todoDraft.text;
        const parsed = parseSmartTaskSafe(rawText);
        const scheduleKey = getSmartScheduleKey(parsed);

        // If the user changed the schedule tokens or cleared text, re-enable smart schedule detection
        if (!scheduleKey || scheduleKey !== todoDraft.ignoredScheduleKey) {
          todoDraft.ignoreParsedSchedule = false;
          todoDraft.ignoredScheduleKey = "";
        }

        const ignoreSchedule = Boolean(todoDraft.ignoreParsedSchedule);
        const activeTokens = ignoreSchedule
          ? parsed.tokens.filter(tok => tok.type === "tag" || tok.type === "priority")
          : parsed.tokens;

        if (backdrop) {
          backdrop.innerHTML = renderHighlightedInputHtml(rawText, activeTokens);
          syncBackdropScroll();
          requestAnimationFrame(syncBackdropScroll);
        }

        if (previewBar) {
          const html = renderSmartPreviewHtml(parsed, ignoreSchedule);
          previewBar.innerHTML = html;
          previewBar.classList.toggle("hidden", !html);
          const clearBtn = previewBar.querySelector("[data-action='clear-smart-reminder']");
          if (clearBtn) {
            clearBtn.addEventListener("click", () => {
              todoDraft.ignoreParsedSchedule = true;
              todoDraft.ignoredScheduleKey = scheduleKey;
              updateSmartUI();
              if (input) input.focus();
            });
          }
        }
      };

      if (input) {
        input.addEventListener("input", () => {
          todoDraft.text = input.value;
          updateSmartUI();
        });
        input.addEventListener("scroll", syncBackdropScroll, { passive: true });
        input.addEventListener("keyup", syncBackdropScroll, { passive: true });
        input.addEventListener("click", syncBackdropScroll, { passive: true });
        input.addEventListener("select", syncBackdropScroll, { passive: true });
        input.addEventListener("focus", () => {
          syncBackdropScroll();
          requestAnimationFrame(syncBackdropScroll);
        });
        updateSmartUI();
      }
      if (dueInput) {
        const onDueChange = () => {
          todoDraft.due = dueInput.value || "";
        };
        dueInput.addEventListener("input", onDueChange);
        dueInput.addEventListener("change", onDueChange);
      }
      if (starBtn) {
        starBtn.addEventListener("click", () => {
          todoDraft.starred = !todoDraft.starred;
          syncStarBtnUI();
        });
      }
      todoForm.addEventListener("submit", e => {
        e.preventDefault();
        const rawText = (input ? input.value : todoDraft.text).trim();
        if (!rawText) return;

        const nowDate = new Date();
        const parsed = parseSmartTaskSafe(rawText, nowDate);
        const scheduleKey = getSmartScheduleKey(parsed);
        const ignoreSchedule = Boolean(todoDraft.ignoreParsedSchedule && scheduleKey && scheduleKey === todoDraft.ignoredScheduleKey);

        const manualDue = (dueInput ? dueInput.value : todoDraft.due) || "";
        const useParsedSchedule = Boolean(!ignoreSchedule && parsed.dueDate);

        let due = manualDue;
        let dueDateIso = null;
        let hasReminder = false;

        if (useParsedSchedule && parsed.dueDate) {
          dueDateIso = parsed.dueDate.toISOString();
          due = dateKey(parsed.dueDate);
          hasReminder = Boolean(parsed.hasExplicitTime && parsed.dueDate.getTime() > nowDate.getTime());
        } else if (manualDue) {
          due = manualDue;
        }

        let finalTitle = rawText;
        if (!ignoreSchedule) {
          finalTitle = parsed.cleanTitle || rawText;
        } else if (parsed.tags.length > 0) {
          // Only strip #tag/!priority tokens when the user explicitly cleared the detected schedule
          let stripped = rawText;
          const tagTokens = parsed.tokens
            .filter(tok => tok.type === "tag" || tok.type === "priority")
            .sort((a, b) => b.start - a.start);
          for (const tok of tagTokens) {
            stripped = stripped.slice(0, tok.start) + " " + stripped.slice(tok.end);
          }
          finalTitle = stripped.replace(/\s+/g, " ").trim() || rawText;
        }

        const id = uid("td");
        const notificationId = hasReminder ? computeTodoNotificationId(id) : null;
        const starred = Boolean(todoDraft.starred || parsed.priority);
        const now = nowDate.getTime();

        state.todos.unshift({
          id,
          text: finalTitle,
          completed: false,
          completedAt: null,
          starred,
          due,
          dueDate: dueDateIso,
          hasReminder,
          notificationId,
          tags: Array.isArray(parsed.tags) ? parsed.tags : [],
          createdAt: now,
          updatedAt: now,
          deletedAt: null
        });

        todoDraft.text = "";
        todoDraft.due = "";
        todoDraft.starred = false;
        todoDraft.ignoreParsedSchedule = false;
        todoDraft.ignoredScheduleKey = "";
        if (input) input.value = "";
        if (dueInput) dueInput.value = "";
        syncStarBtnUI();
        updateSmartUI();

        if (hasReminder) {
          ensureTaskNotificationPermission();
        }

        saveState();
        if (!renderTodosList()) render();

        if (hasReminder && parsed.dueDate) {
          showToast(`🔔 Reminder set · ${formatTodoSchedule(parsed.dueDate, true, nowDate)}`);
        }
      });
    }
    const todoListContainer = main.querySelector("#todo-list-container");
    if (todoListContainer) {
      bindTodoListEvents(todoListContainer);
    }

    // Routines & Pomodoro
    main.querySelectorAll("[data-action='set-routines-subtab']").forEach(el => {
      el.addEventListener("click", () => {
        routinesSubTab = el.dataset.subtab === "routines" ? "routines" : "pomodoro";
        render();
      });
    });
    if (currentTab === "routines" && routinesSubTab === "pomodoro" && window.ColdStartPomodoro) {
      window.ColdStartPomodoro.bindEvents(main);
    }
    main.querySelectorAll("[data-action='add-routine']").forEach(el => {
      el.addEventListener("click", () => openRoutineModal(null));
    });
    main.querySelectorAll("[data-action='edit-routine']").forEach(el => {
      el.addEventListener("click", () => openRoutineModal(el.dataset.id));
    });
    main.querySelectorAll("[data-action='play-routine']").forEach(el => {
      el.addEventListener("click", () => openRoutinePlayer(el.dataset.id));
    });

    // Journal
    const strip = main.querySelector("#journal-date-strip");
    if (strip) strip.scrollLeft = strip.scrollWidth;

    main.querySelectorAll("[data-action='select-journal-date']").forEach(el => {
      el.addEventListener("click", () => {
        selectedJournalDate = el.dataset.day;
        render();
      });
    });
    main.querySelectorAll("[data-action='set-mood']").forEach(el => {
      el.addEventListener("click", () => {
        const cur = state.journal[selectedJournalDate] || { mood: "", win: "", grateful: "", focus: "", note: "" };
        cur.mood = cur.mood === el.dataset.mood ? "" : el.dataset.mood;
        state.journal[selectedJournalDate] = cur;
        saveState(cur);
        render();
      });
    });
    main.querySelectorAll("[data-jfield]").forEach(el => {
      el.addEventListener("input", () => {
        const cur = state.journal[selectedJournalDate] || { mood: "", win: "", grateful: "", focus: "", note: "" };
        cur[el.dataset.jfield] = el.value;
        state.journal[selectedJournalDate] = cur;
        saveState(cur);
        const words = [cur.win, cur.grateful, cur.focus, cur.note].join(" ").trim().split(/\s+/).filter(Boolean).length;
        const wc = document.getElementById("journal-word-count");
        if (wc) wc.textContent = `${words} ${words === 1 ? "word" : "words"}`;
      });
    });

    // Score Chart Day Selection
    main.querySelectorAll("[data-action='select-score-day']").forEach(el => {
      el.addEventListener("click", () => {
        selectedScoreDay = el.dataset.day;
        render();
      });
    });
  }

  function openTodoModal(todoId) {
    const t = state.todos.find(x => x.id === todoId && !x.deletedAt);
    if (!t) return;

    const existingDt = t.dueDate && Number.isFinite(Date.parse(t.dueDate)) ? new Date(Date.parse(t.dueDate)) : null;
    const dueVal = t.due || (existingDt ? dateKey(existingDt) : "");
    const timeVal = existingDt && t.hasReminder
      ? `${String(existingDt.getHours()).padStart(2, "0")}:${String(existingDt.getMinutes()).padStart(2, "0")}`
      : "";
    const tagsVal = Array.isArray(t.tags) ? t.tags.join(" ") : "";

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Edit To-Do</h3>
        <button type="button" class="icon-btn" data-action="close-modal">✕</button>
      </div>
      <form id="todo-edit-form">
        <div class="field">
          <label for="te-text">Task</label>
          <input id="te-text" class="input" type="text" required maxlength="300" value="${esc(t.text)}" />
        </div>
        <div class="todo-modal-grid">
          <div class="field">
            <label for="te-due">Date</label>
            <input id="te-due" class="input" type="date" value="${esc(dueVal)}" />
          </div>
          <div class="field">
            <label for="te-time">Reminder Time</label>
            <input id="te-time" class="input" type="time" value="${esc(timeVal)}" />
          </div>
        </div>
        <div class="field">
          <label for="te-tags">Tags (space-separated, e.g. #chem !urgent)</label>
          <input id="te-tags" class="input" type="text" placeholder="#chem #school" value="${esc(tagsVal)}" />
        </div>
        <label class="todo-modal-toggle">
          <input id="te-starred" type="checkbox" ${t.starred ? "checked" : ""} />
          <span>★ High priority</span>
        </label>
        <div class="modal-actions" style="display:flex;gap:8px;margin-top:14px">
          <button type="button" class="btn-danger btn-sm" id="te-delete">Delete</button>
          <div style="flex:1"></div>
          <button type="button" class="btn-ghost btn-sm" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn-gold btn-sm">Save</button>
        </div>
      </form>
    `);

    const form = document.getElementById("todo-edit-form");
    const delBtn = document.getElementById("te-delete");
    if (delBtn) {
      delBtn.addEventListener("click", () => {
        const now = Date.now();
        t.deletedAt = now;
        t.updatedAt = now;
        cancelTodoNotification(t);
        saveState();
        closeModal();
        if (!renderTodosList()) render();
        showToast("To-do deleted");
      });
    }
    if (form) {
      form.addEventListener("submit", e => {
        e.preventDefault();
        const nextText = (document.getElementById("te-text")?.value || "").trim();
        if (!nextText) return;
        const nextDue = (document.getElementById("te-due")?.value || "").trim();
        const nextTime = (document.getElementById("te-time")?.value || "").trim();
        const nextTagsRaw = (document.getElementById("te-tags")?.value || "").trim();
        const nextStarred = Boolean(document.getElementById("te-starred")?.checked);

        const nextTags = nextTagsRaw
          ? Array.from(
              new Set(
                nextTagsRaw
                  .split(/\s+/)
                  .map(s => s.trim().toLowerCase())
                  .filter(Boolean)
                  .map(s => (s.startsWith("#") || s.startsWith("!") ? s : `#${s}`))
              )
            ).slice(0, 12)
          : [];

        let nextDueDateIso = null;
        let nextHasReminder = false;
        let finalDue = nextDue;

        if (nextTime) {
          const [hh, mm] = nextTime.split(":").map(Number);
          const baseKey = nextDue || dateKey();
          const [y, m, d] = baseKey.split("-").map(Number);
          if (Number.isFinite(hh) && Number.isFinite(mm) && Number.isFinite(y)) {
            const dt = new Date(y, m - 1, d, hh, mm, 0, 0);
            if (!nextDue && dt.getTime() <= Date.now()) {
              dt.setDate(dt.getDate() + 1);
            }
            nextDueDateIso = dt.toISOString();
            finalDue = dateKey(dt);
            nextHasReminder = true;
          }
        } else if (nextDue) {
          const [y, m, d] = nextDue.split("-").map(Number);
          if (Number.isFinite(y)) {
            nextDueDateIso = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
          }
        }

        const prevNotifId = t.notificationId;
        t.text = nextText;
        t.due = finalDue;
        t.dueDate = nextDueDateIso;
        t.hasReminder = nextHasReminder;
        t.notificationId = nextHasReminder ? (prevNotifId || computeTodoNotificationId(t.id)) : null;
        t.tags = nextTags;
        t.starred = nextStarred;
        t.updatedAt = Date.now();

        if (!nextHasReminder && prevNotifId) {
          cancelTodoNotification({ id: t.id, notificationId: prevNotifId });
        } else if (nextHasReminder) {
          ensureTaskNotificationPermission();
        }

        saveState();
        closeModal();
        if (!renderTodosList()) render();
        showToast(nextHasReminder ? "Task & reminder updated ✓" : "To-do updated ✓");
      });
    }
  }

  function bindTodoListEvents(container) {
    if (!container) return;
    container.querySelectorAll("[data-action='edit-todo']").forEach(el => {
      el.addEventListener("click", () => openTodoModal(el.dataset.id));
      el.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openTodoModal(el.dataset.id);
        }
      });
    });
    container.querySelectorAll("[data-action='toggle-todo']").forEach(el => {
      el.addEventListener("click", () => {
        const t = state.todos.find(x => x.id === el.dataset.id && !x.deletedAt);
        if (!t) return;
        const now = Date.now();
        t.completed = !t.completed;
        t.completedAt = t.completed ? now : null;
        t.updatedAt = now;
        if (t.completed) {
          cancelTodoNotification(t);
        }
        saveState();
        if (!renderTodosList()) render();
      });
    });
    container.querySelectorAll("[data-action='star-todo']").forEach(el => {
      el.addEventListener("click", () => {
        const t = state.todos.find(x => x.id === el.dataset.id && !x.deletedAt);
        if (!t) return;
        t.starred = !t.starred;
        saveState(t);
        if (!renderTodosList()) render();
      });
    });
    container.querySelectorAll("[data-action='delete-todo']").forEach(el => {
      el.addEventListener("click", () => {
        const t = state.todos.find(x => x.id === el.dataset.id && !x.deletedAt);
        if (!t) return;
        const now = Date.now();
        t.deletedAt = now;
        t.updatedAt = now;
        cancelTodoNotification(t);
        saveState();
        if (!renderTodosList()) render();
      });
    });
    container.querySelectorAll("[data-action='toggle-done-todos']").forEach(el => {
      el.addEventListener("click", () => {
        showCompletedTodos = !showCompletedTodos;
        if (!renderTodosList()) render();
      });
    });
    container.querySelectorAll("[data-action='clear-done-todos']").forEach(el => {
      el.addEventListener("click", () => {
        const now = Date.now();
        let changed = false;
        state.todos.forEach(t => {
          if (!t.deletedAt && t.completed) {
            t.deletedAt = now;
            t.updatedAt = now;
            cancelTodoNotification(t);
            changed = true;
          }
        });
        if (changed) {
          saveState();
          if (!renderTodosList()) render();
          showToast("Completed to-dos cleared");
        }
      });
    });
  }

  /* -------------------- Service Worker & Sync Exports -------------------- */
  function registerServiceWorker() {
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      const register = () => {
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register);
    }
  }

  window.mergeStates = mergeStates;
  window.ColdStartSync = {
    SCHEMA_VERSION,
    migrateState,
    mergeStates
  };
  window.openQuickStartGuide = openQuickStartGuide;
  window.openAuthScreen = openAuthScreen;
  window.ColdStartApp = {
    checkNativeLaunch: () => {
      if (window.ColdStartPomodoro && typeof window.ColdStartPomodoro.checkNativeLaunch === "function") {
        return window.ColdStartPomodoro.checkNativeLaunch();
      }
      return false;
    }
  };

  /* -------------------- Global Listeners & Boot -------------------- */
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      currentTab = btn.dataset.tab;
      render();
    });
  });

  document.getElementById("btn-settings").addEventListener("click", openSettingsModal);
  const syncPill = document.getElementById("sync-status-pill");
  if (syncPill) {
    syncPill.addEventListener("click", () => {
      if (window.ColdStartCloud?.isSignedIn()) openSettingsModal();
      else openAuthScreen("signin");
    });
  }

  let disposeNotifications = null;
  if (window.ColdStartNotifications && typeof window.ColdStartNotifications.initialize === "function") {
    window.ColdStartNotifications.initialize({
      getTasks: () => state.todos || [],
      markTaskDone: markTaskDoneFromNotification,
      snoozeTask: snoozeTaskFromNotification,
      syncFromNativeStorage: syncStateFromNativeStorage,
      onToast: showToast,
      onPlayChime: () => playChime("step"),
      onOpenTodos: todoId => {
        currentTab = "todos";
        render();
        if (todoId) {
          const item = state.todos.find(x => x.id === todoId && !x.deletedAt);
          if (item) showToast(`🔔 ${item.text}`);
        }
      }
    }).then(cleanup => {
      disposeNotifications = cleanup;
      window.ColdStartNotifications.checkDueWebReminders();
    }).catch(() => {});

    window.addEventListener("pagehide", () => {
      if (typeof disposeNotifications === "function") {
        disposeNotifications();
        disposeNotifications = null;
      }
    });

    // Handle URL-based notification action when PWA was cold-opened from an action button
    try {
      const urlParams = new URLSearchParams(window.location.search || "");
      const urlTodoAction = urlParams.get("todoAction");
      const urlTodoId = urlParams.get("todoId");
      if (urlTodoAction && urlTodoId) {
        window.ColdStartNotifications.handleActionPerformed({
          actionId: urlTodoAction,
          taskId: urlTodoId
        });
      }
    } catch (_) {}

    // Request runtime notification permission cleanly on native Android/iOS startup
    if (window.ColdStartNotifications.isNativePlatform && window.ColdStartNotifications.isNativePlatform()) {
      ensureTaskNotificationPermission();
    }
  }

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      const authRoot = document.getElementById("auth-root");
      if (authRoot && !authRoot.classList.contains("hidden")) {
        closeAuthScreen();
      }
    }
  });

  document.getElementById("modal-root").addEventListener("click", e => {
    if (e.target.id === "modal-root" || e.target.closest("[data-action='close-modal']")) {
      if (quickStartModalActive) {
        quickStartModalActive = false;
        markOnboardingDone();
      }
      closeModal();
    }
  });

  const mainContentEl = document.getElementById("main-content");
  if (mainContentEl) {
    mainContentEl.addEventListener("focusout", () => {
      if (!pendingSyncRender) return;
      setTimeout(() => {
        if (!pendingSyncRender) return;
        if (hasFocusedMainInput()) return;
        pendingSyncRender = false;
        handleSyncedStateMerge();
      }, 0);
    });
  }

  if (window.ColdStartCloud && typeof window.ColdStartCloud.configureApp === "function") {
    window.ColdStartCloud.onStatusChange(updateSyncStatusUI);
    window.ColdStartCloud.configureApp({
      getState: () => state,
      saveState,
      mergeStates,
      onStateMerged: () => {
        handleSyncedStateMerge();
      },
      onPasswordRecovery: () => {
        openAuthScreen("recovery");
      }
    });
    updateSyncStatusUI(window.ColdStartCloud.getStatus());
  }

  if (window.ColdStartPomodoro && typeof window.ColdStartPomodoro.configure === "function") {
    window.ColdStartPomodoro.configure({
      getSettings: () => state.settings.pomodoro,
      isSoundEnabled: () => state.settings.soundEnabled,
      savePomodoroSettings: next => {
        state.settings.pomodoro = next;
        saveState(state.settings);
      },
      getReminders: () => activeReminders(),
      getHabits: () => activeHabits(),
      saveReminder: data => {
        state.reminders = state.reminders || [];
        const now = Date.now();
        const existing = data.id ? state.reminders.find(r => r.id === data.id && !r.deletedAt) : null;
        if (existing) {
          Object.assign(existing, {
            task: data.task,
            durationMin: data.durationMin,
            time: data.time,
            days: data.days,
            enabled: Boolean(data.enabled),
            updatedAt: now
          });
        } else {
          state.reminders.push({
            id: uid("rem"),
            task: data.task,
            durationMin: data.durationMin,
            time: data.time,
            days: data.days,
            enabled: Boolean(data.enabled),
            updatedAt: now,
            deletedAt: null
          });
        }
        saveState();
      },
      toggleReminder: id => {
        const rem = (state.reminders || []).find(r => r.id === id && !r.deletedAt);
        if (!rem) return null;
        rem.enabled = !rem.enabled;
        saveState(rem);
        return rem;
      },
      deleteReminder: id => {
        const rem = (state.reminders || []).find(r => r.id === id && !r.deletedAt);
        if (!rem) return false;
        const now = Date.now();
        rem.deletedAt = now;
        rem.updatedAt = now;
        saveState();
        return true;
      },
      openModal,
      closeModal,
      showToast,
      onViewUpdate: () => {
        if (currentTab === "routines" && routinesSubTab === "pomodoro") render();
      },
      onOpenPomodoro: () => {
        currentTab = "routines";
        routinesSubTab = "pomodoro";
        render();
      },
      onOpenTodos: todoId => {
        currentTab = "todos";
        render();
        if (todoId) {
          const item = state.todos.find(x => x.id === todoId && !x.deletedAt);
          if (item) {
            showToast(`🔔 ${item.text}`);
          }
        }
      }
    });
  }

  registerServiceWorker();

  document.querySelectorAll("[data-lp-action]").forEach(el => {
    el.addEventListener("click", e => {
      const action = el.dataset.lpAction;
      if (action === "open-app") {
        if (location.hash === "#home") {
          try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
        }
        enterWebApp({ triggerOnboarding: true });
      } else if (action === "signin") {
        openAuthScreen("signin", { returnTo: "landing" });
      } else if (action === "signup") {
        openAuthScreen("signup", { returnTo: "landing" });
      } else if (action === "scroll-top") {
        e.preventDefault();
        const lv = document.getElementById("landing-view");
        if (lv) lv.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  });

  const topbarBrand = document.getElementById("topbar-brand");
  if (topbarBrand && !isNativeOrStandalone()) {
    topbarBrand.style.cursor = "pointer";
    topbarBrand.title = "ColdStarter Home";
    topbarBrand.addEventListener("click", showLandingView);
  }

  const initialHash = String(location.hash || "").toLowerCase();
  const hasSupabaseHash = /access_token=|error=/.test(initialHash);
  const alreadySignedIn = Boolean(window.ColdStartCloud?.isSignedIn());

  if (isNativeOrStandalone() || hasSupabaseHash || initialHash === "#app" || (alreadySignedIn && initialHash !== "#home")) {
    enterWebApp({ triggerOnboarding: true });
  } else {
    render();
    showLandingView();
    if (initialHash === "#login" || initialHash === "#signin") {
      openAuthScreen("signin", { returnTo: "landing" });
    } else if (initialHash === "#signup") {
      openAuthScreen("signup", { returnTo: "landing" });
    }
  }
})();
