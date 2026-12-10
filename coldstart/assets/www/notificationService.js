/**
 * ColdStarter Interactive Notification Service (Browser / WebView Runtime)
 * Mirrors src/services/notificationService.ts — zero-dependency, strict-CSP safe.
 */
((globalScope) => {
  "use strict";

  const REMINDER_CHANNEL_ID = "coldstart_reminders";
  const REMINDER_CHANNEL_NAME = "Task Reminders";
  const REMINDER_CHANNEL_DESC = "Interactive to-do reminders with Mark Done and Snooze actions";

  const TASK_ACTION_TYPE_ID = "COLDSTART_TASK_REMINDER";
  const ACTION_MARK_DONE = "MARK_DONE";
  const ACTION_SNOOZE_15M = "SNOOZE_15M";
  const SNOOZE_DURATION_MS = 15 * 60 * 1000;

  const FIRED_STORAGE_KEY = "coldstart_todo_fired_reminders";
  const MAX_TIMEOUT_MS = 2147483000;

  function getDeterministicNotificationId(taskId) {
    if (globalScope.ColdStartTaskParser && typeof globalScope.ColdStartTaskParser.computeNotificationId === "function") {
      const id = globalScope.ColdStartTaskParser.computeNotificationId(taskId);
      return Math.abs(id) || 1;
    }
    const str = String(taskId || "");
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const id = 200000 + ((hash >>> 0) % 1999800000);
    return Math.abs(id) || 1;
  }

  function toLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function isNativeColdStartBridge() {
    return Boolean(
      globalScope &&
      globalScope.ColdStartBridge &&
      typeof globalScope.ColdStartBridge.syncTaskReminders === "function"
    );
  }

  function getCapacitorLocalNotifications() {
    const cap = globalScope && globalScope.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) {
      return null;
    }
    return (cap.Plugins && cap.Plugins.LocalNotifications) || null;
  }

  function isNativePlatform() {
    return isNativeColdStartBridge() || Boolean(getCapacitorLocalNotifications());
  }

  let callbacks = null;
  let initialized = false;
  const webTimers = new Map();
  let webWatcher = null;
  let cleanups = [];

  function readFiredMap() {
    try {
      if (typeof localStorage === "undefined") return {};
      const raw = localStorage.getItem(FIRED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function markFired(fireKey) {
    try {
      if (typeof localStorage === "undefined") return;
      const map = readFiredMap();
      const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const cleaned = {};
      for (const [k, v] of Object.entries(map)) {
        if (typeof v === "number" && v >= cutoff) cleaned[k] = v;
      }
      cleaned[fireKey] = Date.now();
      localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(cleaned));
    } catch (_) {}
  }

  function fireWebReminder(item) {
    const fireKey = `${item.id}@${item.triggerAtMs}`;
    if (readFiredMap()[fireKey]) return;
    markFired(fireKey);

    if (callbacks && typeof callbacks.onPlayChime === "function") callbacks.onPlayChime();
    if (callbacks && typeof callbacks.onToast === "function") callbacks.onToast(`⏰ ${item.title}`);

    try {
      if (
        typeof Notification === "undefined" ||
        Notification.permission !== "granted" ||
        typeof location === "undefined" ||
        !location.protocol.startsWith("http")
      ) {
        return;
      }
      const options = {
        body: item.title,
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        tag: `coldstart-todo-${item.notificationId}`,
        data: {
          openTodos: true,
          todoId: item.id,
          taskTitle: item.title,
          notificationId: item.notificationId
        },
        actions: [
          { action: ACTION_MARK_DONE, title: "Mark Done" },
          { action: ACTION_SNOOZE_15M, title: "Snooze 15m" }
        ]
      };
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.ready
          .then(reg => {
            if (reg && typeof reg.showNotification === "function") {
              return reg.showNotification("Task Reminder", options);
            }
            new Notification("Task Reminder", options);
          })
          .catch(() => {
            try { new Notification("Task Reminder", options); } catch (_) {}
          });
      } else {
        new Notification("Task Reminder", options);
      }
    } catch (_) {}
  }

  function scheduleWebTimer(item) {
    const existing = webTimers.get(item.id);
    if (existing) clearTimeout(existing);

    const delay = item.triggerAtMs - Date.now();
    if (delay > 0 && delay <= MAX_TIMEOUT_MS) {
      const timerId = setTimeout(() => {
        webTimers.delete(item.id);
        fireWebReminder(item);
      }, delay);
      webTimers.set(item.id, timerId);
    }
  }

  function checkDueWebReminders() {
    if (isNativePlatform()) return;
    const tasks = callbacks && typeof callbacks.getTasks === "function" ? callbacks.getTasks() : [];
    const now = Date.now();
    const fired = readFiredMap();

    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t || t.deletedAt || t.completed || !t.hasReminder || !t.dueDate) continue;
      const triggerAtMs = Date.parse(t.dueDate);
      if (!Number.isFinite(triggerAtMs)) continue;
      const delta = now - triggerAtMs;
      if (delta >= 0 && delta <= 10 * 60 * 1000) {
        const fireKey = `${t.id}@${triggerAtMs}`;
        if (!fired[fireKey]) {
          fireWebReminder({
            id: t.id,
            notificationId:
              Number.isInteger(t.notificationId) && t.notificationId > 0
                ? t.notificationId
                : getDeterministicNotificationId(t.id),
            title: t.text,
            triggerAtMs
          });
        }
      }
    }
  }

  function dismissDeliveredNotification(taskId, explicitNotifId) {
    const notifId =
      Number.isInteger(explicitNotifId) && explicitNotifId > 0
        ? explicitNotifId
        : getDeterministicNotificationId(taskId);

    if (globalScope.ColdStartBridge && typeof globalScope.ColdStartBridge.dismissTaskNotification === "function") {
      try { globalScope.ColdStartBridge.dismissTaskNotification(notifId); } catch (_) {}
      return;
    }
    if (globalScope.ColdStartBridge && typeof globalScope.ColdStartBridge.cancelTaskReminder === "function") {
      try { globalScope.ColdStartBridge.cancelTaskReminder(notifId); } catch (_) {}
      return;
    }
    const capLocal = getCapacitorLocalNotifications();
    if (capLocal && typeof capLocal.removeDeliveredNotifications === "function") {
      capLocal.removeDeliveredNotifications({ notifications: [{ id: notifId }] }).catch(() => {});
    }
  }

  function scheduleTaskReminder(task) {
    if (!task || task.deletedAt || task.completed || !task.hasReminder || !task.dueDate) {
      return null;
    }
    const triggerAtMs = Date.parse(task.dueDate);
    if (!Number.isFinite(triggerAtMs) || triggerAtMs <= Date.now()) {
      return null;
    }
    const notifId =
      Number.isInteger(task.notificationId) && task.notificationId > 0
        ? task.notificationId
        : getDeterministicNotificationId(task.id);

    if (globalScope.ColdStartBridge && typeof globalScope.ColdStartBridge.scheduleTaskReminder === "function") {
      try {
        globalScope.ColdStartBridge.scheduleTaskReminder(notifId, task.id, task.text, triggerAtMs);
      } catch (_) {}
      return notifId;
    }

    const capLocal = getCapacitorLocalNotifications();
    if (capLocal && typeof capLocal.schedule === "function") {
      capLocal
        .schedule({
          notifications: [
            {
              id: notifId,
              title: "Task Reminder",
              body: task.text,
              channelId: REMINDER_CHANNEL_ID,
              actionTypeId: TASK_ACTION_TYPE_ID,
              schedule: { at: new Date(triggerAtMs), allowWhileIdle: true },
              extra: { taskId: task.id, taskTitle: task.text }
            }
          ]
        })
        .catch(() => {});
      return notifId;
    }

    scheduleWebTimer({
      id: task.id,
      notificationId: notifId,
      title: task.text,
      triggerAtMs
    });
    return notifId;
  }

  function cancelTaskReminder(taskId, explicitNotifId) {
    const notifId =
      Number.isInteger(explicitNotifId) && explicitNotifId > 0
        ? explicitNotifId
        : getDeterministicNotificationId(taskId);

    if (globalScope.ColdStartBridge && typeof globalScope.ColdStartBridge.cancelTaskReminder === "function") {
      try { globalScope.ColdStartBridge.cancelTaskReminder(notifId); } catch (_) {}
      return;
    }

    const capLocal = getCapacitorLocalNotifications();
    if (capLocal) {
      if (typeof capLocal.cancel === "function") {
        capLocal.cancel({ notifications: [{ id: notifId }] }).catch(() => {});
      }
      if (typeof capLocal.removeDeliveredNotifications === "function") {
        capLocal.removeDeliveredNotifications({ notifications: [{ id: notifId }] }).catch(() => {});
      }
      return;
    }

    const existing = webTimers.get(taskId);
    if (existing) {
      clearTimeout(existing);
      webTimers.delete(taskId);
    }
  }

  function syncAllTaskReminders(tasks) {
    const now = Date.now();
    const upcoming = (tasks || [])
      .filter(t => t && !t.deletedAt && !t.completed && t.hasReminder && t.dueDate)
      .map(t => {
        const triggerAtMs = Date.parse(t.dueDate);
        const notificationId =
          Number.isInteger(t.notificationId) && t.notificationId > 0
            ? t.notificationId
            : getDeterministicNotificationId(t.id);
        return {
          id: t.id,
          notificationId,
          title: t.text,
          triggerAtMs
        };
      })
      .filter(item => Number.isFinite(item.triggerAtMs) && item.triggerAtMs > now);

    if (globalScope.ColdStartBridge && typeof globalScope.ColdStartBridge.syncTaskReminders === "function") {
      try {
        globalScope.ColdStartBridge.syncTaskReminders(JSON.stringify(upcoming));
      } catch (_) {}
      return;
    }

    for (const timer of webTimers.values()) {
      clearTimeout(timer);
    }
    webTimers.clear();

    for (let i = 0; i < upcoming.length; i++) {
      scheduleWebTimer(upcoming[i]);
    }

    if (!webWatcher && typeof setInterval === "function") {
      webWatcher = setInterval(checkDueWebReminders, 15000);
    }
  }

  function handleActionPerformed(payload) {
    if (!payload || typeof payload !== "object" || !payload.taskId) return false;
    const actionId = String(payload.actionId || "");
    const taskId = String(payload.taskId);
    const notificationId = payload.notificationId;
    const snoozedUntilMs = payload.snoozedUntilMs;
    const handledByNative = Boolean(payload.handledByNative);

    if (actionId === ACTION_MARK_DONE) {
      if (handledByNative && callbacks && typeof callbacks.syncFromNativeStorage === "function") {
        callbacks.syncFromNativeStorage();
      } else if (callbacks && typeof callbacks.markTaskDone === "function") {
        callbacks.markTaskDone(taskId);
      }
      dismissDeliveredNotification(taskId, notificationId);
      if (callbacks && typeof callbacks.onToast === "function") {
        callbacks.onToast("Task marked done ✓");
      }
      return true;
    }

    if (actionId === ACTION_SNOOZE_15M) {
      const targetMs =
        typeof snoozedUntilMs === "number" && Number.isFinite(snoozedUntilMs) && snoozedUntilMs > Date.now()
          ? snoozedUntilMs
          : Date.now() + SNOOZE_DURATION_MS;
      const snoozedDate = new Date(targetMs);

      if (handledByNative && callbacks && typeof callbacks.syncFromNativeStorage === "function") {
        callbacks.syncFromNativeStorage();
      } else if (callbacks && typeof callbacks.snoozeTask === "function") {
        const updated = callbacks.snoozeTask(taskId, snoozedDate);
        if (updated) scheduleTaskReminder(updated);
      }
      if (callbacks && typeof callbacks.onToast === "function") {
        callbacks.onToast("Snoozed for 15 minutes ⏰");
      }
      return true;
    }

    if (actionId === "tap" || actionId === "") {
      if (callbacks && typeof callbacks.onOpenTodos === "function") {
        callbacks.onOpenTodos(taskId);
      }
      return true;
    }

    return false;
  }

  function handleNativeAction(jsonOrObj) {
    try {
      const payload = typeof jsonOrObj === "string" ? JSON.parse(jsonOrObj) : jsonOrObj;
      return handleActionPerformed(Object.assign({}, payload || {}, { handledByNative: true }));
    } catch (_) {
      return false;
    }
  }

  function syncFromNativeStorage() {
    if (callbacks && typeof callbacks.syncFromNativeStorage === "function") {
      callbacks.syncFromNativeStorage();
    }
  }

  async function ensurePermissions() {
    try {
      if (globalScope.ColdStartBridge) {
        if (
          typeof globalScope.ColdStartBridge.hasNotificationPermission === "function" &&
          globalScope.ColdStartBridge.hasNotificationPermission()
        ) {
          return "granted";
        }
        if (typeof globalScope.ColdStartBridge.requestNotificationPermission === "function") {
          const res = globalScope.ColdStartBridge.requestNotificationPermission();
          return res === "granted" ? "granted" : res === "prompted" ? "prompted" : "denied";
        }
      }

      const capLocal = getCapacitorLocalNotifications();
      if (capLocal) {
        if (typeof capLocal.checkPermissions === "function") {
          const cur = await capLocal.checkPermissions();
          if (cur && cur.display === "granted") return "granted";
        }
        if (typeof capLocal.requestPermissions === "function") {
          const asked = await capLocal.requestPermissions();
          return asked && asked.display === "granted" ? "granted" : "denied";
        }
      }

      if (
        typeof Notification !== "undefined" &&
        typeof location !== "undefined" &&
        location.protocol.startsWith("http")
      ) {
        if (Notification.permission === "granted") return "granted";
        if (Notification.permission === "default") {
          const perm = await Notification.requestPermission();
          return perm === "granted" ? "granted" : "denied";
        }
        return "denied";
      }
    } catch (_) {}
    return "unsupported";
  }

  function dispose() {
    for (let i = 0; i < cleanups.length; i++) {
      try { cleanups[i](); } catch (_) {}
    }
    cleanups = [];
    for (const timer of webTimers.values()) {
      clearTimeout(timer);
    }
    webTimers.clear();
    if (webWatcher) {
      clearInterval(webWatcher);
      webWatcher = null;
    }
    initialized = false;
  }

  async function initialize(nextCallbacks) {
    callbacks = nextCallbacks || null;
    if (initialized) return dispose;
    initialized = true;

    const capLocal = getCapacitorLocalNotifications();
    if (capLocal) {
      try {
        if (typeof capLocal.createChannel === "function") {
          await capLocal.createChannel({
            id: REMINDER_CHANNEL_ID,
            name: REMINDER_CHANNEL_NAME,
            description: REMINDER_CHANNEL_DESC,
            importance: 5,
            visibility: 1,
            vibration: true
          });
        }
        if (typeof capLocal.registerActionTypes === "function") {
          await capLocal.registerActionTypes({
            types: [
              {
                id: TASK_ACTION_TYPE_ID,
                actions: [
                  { id: ACTION_MARK_DONE, title: "Mark Done", foreground: false },
                  { id: ACTION_SNOOZE_15M, title: "Snooze 15m", foreground: false }
                ]
              }
            ]
          });
        }
        if (typeof capLocal.addListener === "function") {
          const handle = await capLocal.addListener("localNotificationActionPerformed", event => {
            const extra = (event && event.notification && event.notification.extra) || {};
            handleActionPerformed({
              actionId: event.actionId,
              taskId: typeof extra.taskId === "string" ? extra.taskId : "",
              taskTitle: typeof extra.taskTitle === "string" ? extra.taskTitle : "",
              notificationId: event.notification && event.notification.id
            });
          });
          if (handle && typeof handle.remove === "function") {
            cleanups.push(() => { try { handle.remove(); } catch (_) {} });
          }
        }
      } catch (_) {}
    }

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const onSwMessage = event => {
        const data = event && event.data;
        if (!data || typeof data !== "object") return;
        if (data.type === "TODO_NOTIFICATION_ACTION") {
          handleActionPerformed({
            actionId: String(data.actionId || ""),
            taskId: String(data.taskId || ""),
            taskTitle: typeof data.taskTitle === "string" ? data.taskTitle : "",
            notificationId: typeof data.notificationId === "number" ? data.notificationId : undefined
          });
        }
      };
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      cleanups.push(() => navigator.serviceWorker.removeEventListener("message", onSwMessage));
    }

    if (typeof document !== "undefined") {
      const onVisibility = () => {
        if (document.visibilityState === "visible") {
          if (isNativeColdStartBridge()) {
            syncFromNativeStorage();
          } else {
            checkDueWebReminders();
          }
        }
      };
      document.addEventListener("visibilitychange", onVisibility);
      cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
    }

    return dispose;
  }

  function buildSnoozedTaskPatch(taskId, snoozedDate) {
    return {
      due: toLocalDateKey(snoozedDate),
      dueDate: snoozedDate.toISOString(),
      hasReminder: true,
      completed: false,
      completedAt: null,
      notificationId: getDeterministicNotificationId(taskId),
      updatedAt: Date.now()
    };
  }

  const api = {
    REMINDER_CHANNEL_ID,
    TASK_ACTION_TYPE_ID,
    ACTION_MARK_DONE,
    ACTION_SNOOZE_15M,
    SNOOZE_DURATION_MS,
    getDeterministicNotificationId,
    isNativeColdStartBridge,
    isNativePlatform,
    initialize,
    dispose,
    ensurePermissions,
    scheduleTaskReminder,
    cancelTaskReminder,
    dismissDeliveredNotification,
    syncAllTaskReminders,
    checkDueWebReminders,
    handleActionPerformed,
    handleNativeAction,
    syncFromNativeStorage,
    buildSnoozedTaskPatch
  };

  if (globalScope && typeof globalScope === "object") {
    globalScope.ColdStartNotifications = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
