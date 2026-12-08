(() => {
  "use strict";

  const RUNTIME_STORAGE_KEY = "coldstart_pomodoro_runtime";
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
      accent: "#f5b942",
      glow: "rgba(245, 185, 66, 0.36)"
    },
    short_break: {
      id: "short_break",
      label: "Short Break",
      shortLabel: "Short Break",
      accent: "#4ade80",
      glow: "rgba(74, 222, 128, 0.32)"
    },
    long_break: {
      id: "long_break",
      label: "Long Break",
      shortLabel: "Long Break",
      accent: "#38bdf8",
      glow: "rgba(56, 189, 248, 0.34)"
    }
  };

  let hooks = {
    getSettings: () => ({ ...DEFAULT_SETTINGS }),
    isSoundEnabled: () => true,
    savePomodoroSettings: () => {},
    showToast: () => {},
    onViewUpdate: () => {},
    onOpenPomodoro: () => {}
  };

  let ticker = null;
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
    return settings.focusMin * 60 * 1000;
  }

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
    const dur = phaseDurationMs("focus", DEFAULT_SETTINGS);
    return {
      phase: "focus",
      running: false,
      endAt: null,
      remainingMs: dur,
      totalMs: dur,
      completedInCycle: 0,
      completedToday: 0,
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
          const phaseDur = phaseDurationMs(parsed.phase, settings);
          runtime = {
            phase: parsed.phase,
            running: Boolean(parsed.running && typeof parsed.endAt === "number"),
            endAt: typeof parsed.endAt === "number" ? parsed.endAt : null,
            remainingMs:
              typeof parsed.remainingMs === "number" && Number.isFinite(parsed.remainingMs)
                ? Math.max(0, parsed.remainingMs)
                : phaseDur,
            totalMs:
              typeof parsed.totalMs === "number" && parsed.totalMs > 0
                ? parsed.totalMs
                : phaseDur,
            completedInCycle: Math.max(0, Math.min(4, Number(parsed.completedInCycle) || 0)),
            completedToday: isSameDay ? Math.max(0, Number(parsed.completedToday) || 0) : 0,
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

    const dur = phaseDurationMs("focus", settings);
    runtime = {
      phase: "focus",
      running: false,
      endAt: null,
      remainingMs: dur,
      totalMs: dur,
      completedInCycle: 0,
      completedToday: 0,
      date: today
    };
  }

  /* -------------------- Sound & Visual / Browser Alerts -------------------- */
  function playPomodoroChime(finishedPhase) {
    if (hooks.isSoundEnabled && !hooks.isSoundEnabled()) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      // Distinct warm chime: ascending triad for Focus complete, gentle two-tone for Break complete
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
      setTimeout(() => ctx.close().catch(() => {}), 1200);
    } catch (_) {}
  }

  function sendBrowserNotification(title, body) {
    try {
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted" &&
        location.protocol.startsWith("http")
      ) {
        new Notification(title, {
          body,
          icon: "./icon-192.png",
          tag: "coldstart-pomodoro"
        });
      }
    } catch (_) {}
  }

  async function requestNotificationPermission() {
    try {
      if (typeof Notification === "undefined" || !location.protocol.startsWith("http")) {
        hooks.showToast("In-app visual & sound alerts are active");
        return "unsupported";
      }
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        hooks.showToast("Browser alerts enabled ✓");
      } else {
        hooks.showToast("Browser alerts blocked — in-app alerts still active");
      }
      hooks.onViewUpdate();
      return perm;
    } catch (_) {
      return "denied";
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
      document.title = runtime.running
        ? `${formatMMSS(rem)} · ${meta.shortLabel} — ColdStart`
        : "ColdStart";

      const pill = document.getElementById("pomo-live-pill");
      if (pill) {
        if (runtime.running) {
          pill.textContent = `⏱ ${formatMMSS(rem)}`;
          pill.style.setProperty("--pomo-accent", meta.accent);
          pill.title = `${meta.label} running — tap to open Pomodoro`;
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
    } else {
      runtime.running = false;
      runtime.endAt = null;
      stopTicker();
    }

    saveRuntime();
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function completeCurrentPhase() {
    const settings = getSettings();
    const finishedPhase = runtime.phase;
    stopTicker();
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
      if (runtime.completedInCycle >= settings.longBreakEvery) {
        nextPhase = "long_break";
        title = "4 Focus Sessions Complete!";
        body = `Time for a ${settings.longBreakMin}-minute long break.`;
      } else {
        nextPhase = "short_break";
        title = `Focus Session ${runtime.completedInCycle} Complete`;
        body = `Take a ${settings.shortBreakMin}-minute short break.`;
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
      body = `Ready for Focus Session ${upcoming} of ${settings.longBreakEvery}.`;
    }

    alertBanner = { title, body, phase: nextPhase };
    playPomodoroChime(finishedPhase);
    hooks.showToast(`${title} — ${body}`);
    sendBrowserNotification(`ColdStart · ${title}`, body);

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
    updateDocumentTitleAndPill();
    hooks.onViewUpdate();
  }

  function pause() {
    if (!runtime.running) return;
    runtime.remainingMs = getRemainingMs();
    runtime.endAt = null;
    runtime.running = false;
    stopTicker();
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

  function applySettings(nextRaw) {
    const next = normalizeSettings(nextRaw);
    hooks.savePomodoroSettings(next);

    // If timer is paused/idle at full duration (or not started), immediately reflect updated duration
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

  /* -------------------- View Renderer & Event Binding -------------------- */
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

    const notifSupported =
      typeof Notification !== "undefined" &&
      typeof location !== "undefined" &&
      location.protocol.startsWith("http");
    const notifPerm = notifSupported ? Notification.permission : "unsupported";

    const stateText = runtime.running ? "Running" : rem < total ? "Paused" : "Ready";

    return `
      <section class="card pomo-card" style="--pomo-accent:${meta.accent};--pomo-glow:${meta.glow}">
        <div class="pomo-mode-row" role="tablist" aria-label="Pomodoro mode">
          <button type="button" class="pomo-mode-btn ${runtime.phase === "focus" ? "active" : ""}" data-pomo-phase="focus">
            Focus (${settings.focusMin}m)
          </button>
          <button type="button" class="pomo-mode-btn ${runtime.phase === "short_break" ? "active" : ""}" data-pomo-phase="short_break">
            Short (${settings.shortBreakMin}m)
          </button>
          <button type="button" class="pomo-mode-btn ${runtime.phase === "long_break" ? "active" : ""}" data-pomo-phase="long_break">
            Long (${settings.longBreakMin}m)
          </button>
        </div>

        ${alertBanner ? `
          <div class="pomo-alert-banner" role="alert">
            <div>
              <div class="pomo-alert-title">${esc(alertBanner.title)}</div>
              <div class="pomo-alert-body">${esc(alertBanner.body)}</div>
            </div>
            <button type="button" class="icon-btn" style="width:28px;height:28px;border-radius:8px;font-size:12px" id="pomo-dismiss-alert" aria-label="Dismiss alert">✕</button>
          </div>
        ` : ""}

        <div class="pomo-phase-header">
          <span class="pomo-phase-badge">${esc(meta.label)}</span>
          <span class="pomo-session-text">${esc(sessionLabel)}</span>
        </div>

        <div class="pomo-ring-wrap">
          <svg class="ring-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
            <circle class="ring-track" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"></circle>
            <circle id="pomo-ring-fill" class="ring-fill pomo-ring-fill" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}"
              stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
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
          <button type="button" class="btn-ghost" id="pomo-reset" aria-label="Reset timer">↺ Reset</button>
          <button type="button" class="btn-gold pomo-primary-btn" id="pomo-toggle">
            ${runtime.running ? "⏸ Pause" : (rem < total ? "▶ Resume" : "▶ Start")}
          </button>
          <button type="button" class="btn-ghost" id="pomo-skip" aria-label="Skip to next phase">Skip ⏭</button>
        </div>
      </section>

      <details class="card pomo-settings-card" id="pomo-settings-details" ${settingsOpen ? "open" : ""}>
        <summary class="pomo-settings-summary">
          <span>⚙️ Timer Settings</span>
          <span class="section-meta">${settings.focusMin} / ${settings.shortBreakMin} / ${settings.longBreakMin} min</span>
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
            ${notifSupported && notifPerm === "default" ? `
              <button type="button" class="btn-ghost btn-sm" id="pomo-enable-notif">🔔 Browser Alerts</button>
            ` : notifSupported && notifPerm === "granted" ? `
              <span class="section-meta" style="color:var(--green)">🔔 Alerts enabled</span>
            ` : `
              <span class="section-meta">Long break every 4 focus sessions</span>
            `}
            <button type="submit" class="btn-gold btn-sm">Save Settings</button>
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

    const dismissBtn = root.querySelector("#pomo-dismiss-alert");
    if (dismissBtn) {
      dismissBtn.addEventListener("click", () => {
        alertBanner = null;
        hooks.onViewUpdate();
      });
    }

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

    const pill = document.getElementById("pomo-live-pill");
    if (pill && !pill.dataset.bound) {
      pill.dataset.bound = "1";
      pill.addEventListener("click", () => {
        if (typeof hooks.onOpenPomodoro === "function") hooks.onOpenPomodoro();
      });
    }
  }

  /* -------------------- Background Reconcile on Wake / Tab Focus -------------------- */
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && runtime.running) {
        tick();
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
    applySettings,
    getState: () => ({ ...runtime, remainingMs: getRemainingMs(), settings: getSettings() }),
    _reconcile: tick
  };
})();
