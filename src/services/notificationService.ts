/**
 * ColdStarter Interactive Notification Service
 *
 * Provides a platform-guarded, offline-first notification service supporting:
 * - Native Android WebView bridge (`window.ColdStartBridge` + `AlarmManager` + `ReminderReceiver`)
 * - Native iOS WKWebView bridge (`window.ColdStartBridge` + `UNUserNotificationCenter`)
 * - Optional Capacitor `@capacitor/local-notifications` runtime if present
 * - Web / Desktop PWA fallback (Service Worker notifications + `setTimeout` / visibility watcher)
 *
 * Channel: `coldstart_reminders` (high importance, public visibility, vibration)
 * Action Type: `COLDSTART_TASK_REMINDER` with background actions `MARK_DONE` and `SNOOZE_15M`.
 */

import { computeNotificationId as hashTaskId, toLocalDateKey } from "../utils/smartTaskParser.ts";

export const REMINDER_CHANNEL_ID = "coldstart_reminders";
export const REMINDER_CHANNEL_NAME = "Task Reminders";
export const REMINDER_CHANNEL_DESC = "Interactive to-do reminders with Mark Done and Snooze actions";

export const TASK_ACTION_TYPE_ID = "COLDSTART_TASK_REMINDER";
export const ACTION_MARK_DONE = "MARK_DONE";
export const ACTION_SNOOZE_15M = "SNOOZE_15M";
export const SNOOZE_DURATION_MS = 15 * 60 * 1000;

export type NotificationActionId = typeof ACTION_MARK_DONE | typeof ACTION_SNOOZE_15M | string;

export interface ReminderTaskLike {
  id: string;
  text: string;
  completed?: boolean;
  deletedAt?: number | null;
  due?: string;
  dueDate?: string | null;
  hasReminder?: boolean;
  notificationId?: number | null;
  updatedAt?: number;
  completedAt?: number | null;
}

export interface NotificationActionPayload {
  actionId: NotificationActionId;
  taskId: string;
  taskTitle?: string;
  notificationId?: number;
  snoozedUntilMs?: number;
  handledByNative?: boolean;
}

export interface NotificationServiceCallbacks {
  getTasks: () => ReminderTaskLike[];
  markTaskDone: (taskId: string) => ReminderTaskLike | null;
  snoozeTask: (taskId: string, snoozedDate: Date) => ReminderTaskLike | null;
  syncFromNativeStorage?: () => void;
  onToast?: (message: string) => void;
  onPlayChime?: () => void;
  onOpenTodos?: (taskId?: string) => void;
}

interface ColdStartBridgeLike {
  platform?: string;
  hasNotificationPermission?: () => boolean;
  requestNotificationPermission?: () => string;
  syncTaskReminders?: (json: string) => void;
  scheduleTaskReminder?: (notifId: number, taskId: string, title: string, triggerAtMs: number) => void;
  cancelTaskReminder?: (notifId: number) => void;
  dismissTaskNotification?: (notifId: number) => void;
}

interface CapacitorLocalNotificationsLike {
  createChannel?: (channel: {
    id: string;
    name: string;
    description?: string;
    importance: number;
    visibility: number;
    vibration: boolean;
  }) => Promise<void>;
  registerActionTypes?: (options: {
    types: Array<{
      id: string;
      actions: Array<{ id: string; title: string; foreground?: boolean }>;
    }>;
  }) => Promise<void>;
  checkPermissions?: () => Promise<{ display: string }>;
  requestPermissions?: () => Promise<{ display: string }>;
  schedule?: (options: { notifications: Array<Record<string, unknown>> }) => Promise<void>;
  cancel?: (options: { notifications: Array<{ id: number }> }) => Promise<void>;
  removeDeliveredNotifications?: (options: { notifications: Array<{ id: number }> }) => Promise<void>;
  addListener?: (
    eventName: "localNotificationActionPerformed",
    listenerFunc: (event: {
      actionId: string;
      notification: { id: number; extra?: Record<string, unknown> };
    }) => void
  ) => Promise<{ remove: () => Promise<void> }> | { remove: () => void };
}

interface CapacitorGlobalLike {
  isNativePlatform?: () => boolean;
  Plugins?: {
    LocalNotifications?: CapacitorLocalNotificationsLike;
  };
}

const FIRED_STORAGE_KEY = "coldstart_todo_fired_reminders";
const MAX_TIMEOUT_MS = 2147483000;

/**
 * Deterministic positive 32-bit integer notification ID hashed from the task string ID.
 */
export function getDeterministicNotificationId(taskId: string): number {
  const id = hashTaskId(taskId);
  return Math.abs(id) || 1;
}

function getGlobalWindow(): (Window & {
  ColdStartBridge?: ColdStartBridgeLike;
  Capacitor?: CapacitorGlobalLike;
}) | null {
  return typeof window !== "undefined" ? (window as unknown as Window & {
    ColdStartBridge?: ColdStartBridgeLike;
    Capacitor?: CapacitorGlobalLike;
  }) : null;
}

export function isNativeColdStartBridge(): boolean {
  const win = getGlobalWindow();
  return Boolean(win?.ColdStartBridge && typeof win.ColdStartBridge.syncTaskReminders === "function");
}

export function getCapacitorLocalNotifications(): CapacitorLocalNotificationsLike | null {
  const win = getGlobalWindow();
  const cap = win?.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) {
    return null;
  }
  return cap.Plugins?.LocalNotifications ?? null;
}

export function isNativePlatform(): boolean {
  return isNativeColdStartBridge() || Boolean(getCapacitorLocalNotifications());
}

export class NotificationService {
  private callbacks: NotificationServiceCallbacks | null = null;
  private initialized = false;
  private webTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private webWatcher: ReturnType<typeof setInterval> | null = null;
  private cleanups: Array<() => void> = [];

  async initialize(callbacks: NotificationServiceCallbacks): Promise<() => void> {
    this.callbacks = callbacks;

    if (this.initialized) {
      return () => this.dispose();
    }
    this.initialized = true;

    // 1. Optional Capacitor LocalNotifications channel + action type setup (platform-guarded)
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
            const extra = event.notification?.extra || {};
            const taskId = typeof extra.taskId === "string" ? extra.taskId : "";
            const taskTitle = typeof extra.taskTitle === "string" ? extra.taskTitle : "";
            this.handleActionPerformed({
              actionId: event.actionId,
              taskId,
              taskTitle,
              notificationId: event.notification?.id
            });
          });
          if (handle && typeof handle.remove === "function") {
            this.cleanups.push(() => {
              try {
                handle.remove();
              } catch (_) {}
            });
          }
        }
      } catch (_) {}
    }

    // 2. Service Worker notificationclick action messages on Web PWA
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const onSwMessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data || typeof data !== "object") return;
        if (data.type === "TODO_NOTIFICATION_ACTION") {
          this.handleActionPerformed({
            actionId: String(data.actionId || ""),
            taskId: String(data.taskId || ""),
            taskTitle: typeof data.taskTitle === "string" ? data.taskTitle : "",
            notificationId: typeof data.notificationId === "number" ? data.notificationId : undefined
          });
        }
      };
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      this.cleanups.push(() => {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      });
    }

    // 3. Visibility reconciliation (Web fallback + native background state sync)
    if (typeof document !== "undefined") {
      const onVisibility = () => {
        if (document.visibilityState === "visible") {
          if (isNativeColdStartBridge()) {
            this.callbacks?.syncFromNativeStorage?.();
          } else {
            this.checkDueWebReminders();
          }
        }
      };
      document.addEventListener("visibilitychange", onVisibility);
      this.cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
    }

    return () => this.dispose();
  }

  dispose(): void {
    for (const fn of this.cleanups) {
      try {
        fn();
      } catch (_) {}
    }
    this.cleanups = [];
    for (const timer of this.webTimers.values()) {
      clearTimeout(timer);
    }
    this.webTimers.clear();
    if (this.webWatcher) {
      clearInterval(this.webWatcher);
      this.webWatcher = null;
    }
    this.initialized = false;
  }

  async ensurePermissions(): Promise<"granted" | "denied" | "prompted" | "unsupported"> {
    const win = getGlobalWindow();
    try {
      if (win?.ColdStartBridge) {
        if (
          typeof win.ColdStartBridge.hasNotificationPermission === "function" &&
          win.ColdStartBridge.hasNotificationPermission()
        ) {
          return "granted";
        }
        if (typeof win.ColdStartBridge.requestNotificationPermission === "function") {
          const res = win.ColdStartBridge.requestNotificationPermission();
          return res === "granted" ? "granted" : res === "prompted" ? "prompted" : "denied";
        }
      }

      const capLocal = getCapacitorLocalNotifications();
      if (capLocal) {
        if (typeof capLocal.checkPermissions === "function") {
          const current = await capLocal.checkPermissions();
          if (current?.display === "granted") return "granted";
        }
        if (typeof capLocal.requestPermissions === "function") {
          const asked = await capLocal.requestPermissions();
          return asked?.display === "granted" ? "granted" : "denied";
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

  scheduleTaskReminder(task: ReminderTaskLike): number | null {
    if (!task || task.deletedAt || task.completed || !task.hasReminder || !task.dueDate) {
      return null;
    }
    const triggerAtMs = Date.parse(task.dueDate);
    if (!Number.isFinite(triggerAtMs) || triggerAtMs <= Date.now()) {
      return null;
    }
    const notifId =
      Number.isInteger(task.notificationId) && (task.notificationId as number) > 0
        ? (task.notificationId as number)
        : getDeterministicNotificationId(task.id);

    const win = getGlobalWindow();
    if (win?.ColdStartBridge && typeof win.ColdStartBridge.scheduleTaskReminder === "function") {
      try {
        win.ColdStartBridge.scheduleTaskReminder(notifId, task.id, task.text, triggerAtMs);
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

    this.scheduleWebTimer({
      id: task.id,
      notificationId: notifId,
      title: task.text,
      triggerAtMs
    });
    return notifId;
  }

  cancelTaskReminder(taskId: string, explicitNotifId?: number | null): void {
    const notifId =
      Number.isInteger(explicitNotifId) && (explicitNotifId as number) > 0
        ? (explicitNotifId as number)
        : getDeterministicNotificationId(taskId);

    const win = getGlobalWindow();
    if (win?.ColdStartBridge && typeof win.ColdStartBridge.cancelTaskReminder === "function") {
      try {
        win.ColdStartBridge.cancelTaskReminder(notifId);
      } catch (_) {}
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

    const existing = this.webTimers.get(taskId);
    if (existing) {
      clearTimeout(existing);
      this.webTimers.delete(taskId);
    }
  }

  dismissDeliveredNotification(taskId: string, explicitNotifId?: number | null): void {
    const notifId =
      Number.isInteger(explicitNotifId) && (explicitNotifId as number) > 0
        ? (explicitNotifId as number)
        : getDeterministicNotificationId(taskId);

    const win = getGlobalWindow();
    if (win?.ColdStartBridge && typeof win.ColdStartBridge.dismissTaskNotification === "function") {
      try {
        win.ColdStartBridge.dismissTaskNotification(notifId);
      } catch (_) {}
      return;
    }
    if (win?.ColdStartBridge && typeof win.ColdStartBridge.cancelTaskReminder === "function") {
      try {
        win.ColdStartBridge.cancelTaskReminder(notifId);
      } catch (_) {}
      return;
    }

    const capLocal = getCapacitorLocalNotifications();
    if (capLocal && typeof capLocal.removeDeliveredNotifications === "function") {
      capLocal.removeDeliveredNotifications({ notifications: [{ id: notifId }] }).catch(() => {});
    }
  }

  syncAllTaskReminders(tasks: ReminderTaskLike[]): void {
    const now = Date.now();
    const upcoming = (tasks || [])
      .filter(t => !t.deletedAt && !t.completed && t.hasReminder && t.dueDate)
      .map(t => {
        const triggerAtMs = Date.parse(t.dueDate as string);
        const notificationId =
          Number.isInteger(t.notificationId) && (t.notificationId as number) > 0
            ? (t.notificationId as number)
            : getDeterministicNotificationId(t.id);
        return {
          id: t.id,
          notificationId,
          title: t.text,
          triggerAtMs
        };
      })
      .filter(item => Number.isFinite(item.triggerAtMs) && item.triggerAtMs > now);

    const win = getGlobalWindow();
    if (win?.ColdStartBridge && typeof win.ColdStartBridge.syncTaskReminders === "function") {
      try {
        win.ColdStartBridge.syncTaskReminders(JSON.stringify(upcoming));
      } catch (_) {}
      return;
    }

    // Web / Desktop fallback scheduler
    for (const timer of this.webTimers.values()) {
      clearTimeout(timer);
    }
    this.webTimers.clear();

    for (const item of upcoming) {
      this.scheduleWebTimer(item);
    }

    if (!this.webWatcher && typeof setInterval === "function") {
      this.webWatcher = setInterval(() => this.checkDueWebReminders(), 15000);
    }
  }

  /**
   * Handles interactive notification actions (`MARK_DONE`, `SNOOZE_15M`) from Android shade,
   * iOS UNUserNotificationCenter, Capacitor, or Web PWA Service Worker.
   */
  handleActionPerformed(payload: NotificationActionPayload): boolean {
    if (!payload || !payload.taskId) return false;
    const { actionId, taskId, notificationId, snoozedUntilMs, handledByNative } = payload;

    if (actionId === ACTION_MARK_DONE) {
      if (handledByNative && this.callbacks?.syncFromNativeStorage) {
        this.callbacks.syncFromNativeStorage();
      } else {
        this.callbacks?.markTaskDone(taskId);
      }
      this.dismissDeliveredNotification(taskId, notificationId);
      this.callbacks?.onToast?.("Task marked done ✓");
      return true;
    }

    if (actionId === ACTION_SNOOZE_15M) {
      const targetMs =
        typeof snoozedUntilMs === "number" && Number.isFinite(snoozedUntilMs) && snoozedUntilMs > Date.now()
          ? snoozedUntilMs
          : Date.now() + SNOOZE_DURATION_MS;
      const snoozedDate = new Date(targetMs);

      if (handledByNative && this.callbacks?.syncFromNativeStorage) {
        this.callbacks.syncFromNativeStorage();
      } else {
        const updated = this.callbacks?.snoozeTask(taskId, snoozedDate);
        if (updated) {
          this.scheduleTaskReminder(updated);
        }
      }
      this.callbacks?.onToast?.("Snoozed for 15 minutes ⏰");
      return true;
    }

    if (actionId === "tap" || actionId === "") {
      this.callbacks?.onOpenTodos?.(taskId);
      return true;
    }

    return false;
  }

  private scheduleWebTimer(item: {
    id: string;
    notificationId: number;
    title: string;
    triggerAtMs: number;
  }): void {
    const existing = this.webTimers.get(item.id);
    if (existing) clearTimeout(existing);

    const delay = item.triggerAtMs - Date.now();
    if (delay > 0 && delay <= MAX_TIMEOUT_MS) {
      const timerId = setTimeout(() => {
        this.webTimers.delete(item.id);
        this.fireWebReminder(item);
      }, delay);
      this.webTimers.set(item.id, timerId);
    }
  }

  private readFiredMap(): Record<string, number> {
    try {
      if (typeof localStorage === "undefined") return {};
      const raw = localStorage.getItem(FIRED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  private markFired(fireKey: string): void {
    try {
      if (typeof localStorage === "undefined") return;
      const map = this.readFiredMap();
      const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const cleaned: Record<string, number> = {};
      for (const [k, v] of Object.entries(map)) {
        if (typeof v === "number" && v >= cutoff) cleaned[k] = v;
      }
      cleaned[fireKey] = Date.now();
      localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(cleaned));
    } catch (_) {}
  }

  checkDueWebReminders(): void {
    if (isNativePlatform()) return;
    const tasks = this.callbacks?.getTasks() || [];
    const now = Date.now();
    const fired = this.readFiredMap();

    for (const t of tasks) {
      if (t.deletedAt || t.completed || !t.hasReminder || !t.dueDate) continue;
      const triggerAtMs = Date.parse(t.dueDate);
      if (!Number.isFinite(triggerAtMs)) continue;
      const delta = now - triggerAtMs;
      if (delta >= 0 && delta <= 10 * 60 * 1000) {
        const fireKey = `${t.id}@${triggerAtMs}`;
        if (!fired[fireKey]) {
          this.fireWebReminder({
            id: t.id,
            notificationId:
              Number.isInteger(t.notificationId) && (t.notificationId as number) > 0
                ? (t.notificationId as number)
                : getDeterministicNotificationId(t.id),
            title: t.text,
            triggerAtMs
          });
        }
      }
    }
  }

  private fireWebReminder(item: {
    id: string;
    notificationId: number;
    title: string;
    triggerAtMs: number;
  }): void {
    const fireKey = `${item.id}@${item.triggerAtMs}`;
    if (this.readFiredMap()[fireKey]) return;
    this.markFired(fireKey);

    this.callbacks?.onPlayChime?.();
    this.callbacks?.onToast?.(`⏰ ${item.title}`);

    try {
      if (
        typeof Notification === "undefined" ||
        Notification.permission !== "granted" ||
        typeof location === "undefined" ||
        !location.protocol.startsWith("http")
      ) {
        return;
      }
      const options: NotificationOptions & { actions?: Array<{ action: string; title: string }> } = {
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
            try {
              new Notification("Task Reminder", options);
            } catch (_) {}
          });
      } else {
        new Notification("Task Reminder", options);
      }
    } catch (_) {}
  }
}

/**
 * Helper to apply a snooze update to a task object cleanly (immutable-friendly or in-place).
 */
export function buildSnoozedTaskPatch(taskId: string, snoozedDate: Date): {
  due: string;
  dueDate: string;
  hasReminder: boolean;
  completed: boolean;
  completedAt: null;
  notificationId: number;
  updatedAt: number;
} {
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

export const notificationService = new NotificationService();
