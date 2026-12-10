import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  NotificationService,
  REMINDER_CHANNEL_ID,
  TASK_ACTION_TYPE_ID,
  ACTION_MARK_DONE,
  ACTION_SNOOZE_15M,
  SNOOZE_DURATION_MS,
  getDeterministicNotificationId,
  buildSnoozedTaskPatch,
  type ReminderTaskLike
} from "./notificationService.ts";

const require = createRequire(import.meta.url);
const browserService = require("../../coldstart/assets/www/notificationService.js");

const origWindow = (globalThis as Record<string, unknown>).window;

afterEach(() => {
  if (origWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = origWindow;
  }
});

describe("notificationService", () => {
  it("computes deterministic positive 32-bit integer notification IDs", () => {
    const a = getDeterministicNotificationId("td_chem_101");
    const b = getDeterministicNotificationId("td_chem_101");
    const c = getDeterministicNotificationId("td_phys_202");

    assert.equal(a, b);
    assert.notEqual(a, c);
    assert.ok(Number.isInteger(a) && a > 0 && a <= 0x7fffffff);
    assert.equal(browserService.getDeterministicNotificationId("td_chem_101"), a);
  });

  it("registers channel, action types, and listener when Capacitor native runtime is present", async () => {
    const calls: string[] = [];
    let registeredListener: ((ev: { actionId: string; notification: { id: number; extra?: Record<string, unknown> } }) => void) | null = null;
    let listenerRemoved = false;
    const removedDelivered: number[] = [];
    const scheduledNotifs: Array<Record<string, unknown>> = [];

    (globalThis as Record<string, unknown>).window = {
      Capacitor: {
        isNativePlatform: () => true,
        Plugins: {
          LocalNotifications: {
            createChannel: async (ch: Record<string, unknown>) => {
              calls.push(`channel:${ch.id}:${ch.importance}:${ch.visibility}:${ch.vibration}`);
            },
            registerActionTypes: async (opts: { types: Array<{ id: string; actions: Array<{ id: string; foreground?: boolean }> }> }) => {
              const t = opts.types[0];
              calls.push(`actions:${t.id}:${t.actions.map(a => `${a.id}(fg=${a.foreground})`).join(",")}`);
            },
            addListener: async (_name: string, fn: typeof registeredListener) => {
              registeredListener = fn;
              return { remove: async () => { listenerRemoved = true; } };
            },
            schedule: async (opts: { notifications: Array<Record<string, unknown>> }) => {
              scheduledNotifs.push(...opts.notifications);
            },
            removeDeliveredNotifications: async (opts: { notifications: Array<{ id: number }> }) => {
              removedDelivered.push(...opts.notifications.map(n => n.id));
            }
          }
        }
      }
    };

    const tasks: ReminderTaskLike[] = [
      {
        id: "td_1",
        text: "Take class",
        completed: false,
        dueDate: new Date(Date.now() + 60_000).toISOString(),
        hasReminder: true,
        notificationId: getDeterministicNotificationId("td_1")
      }
    ];

    const service = new NotificationService();
    const cleanup = await service.initialize({
      getTasks: () => tasks,
      markTaskDone: id => {
        const t = tasks.find(x => x.id === id) || null;
        if (t) t.completed = true;
        return t;
      },
      snoozeTask: (id, dt) => {
        const t = tasks.find(x => x.id === id) || null;
        if (t) Object.assign(t, buildSnoozedTaskPatch(id, dt));
        return t;
      }
    });

    assert.deepEqual(calls, [
      `channel:${REMINDER_CHANNEL_ID}:5:1:true`,
      `actions:${TASK_ACTION_TYPE_ID}:${ACTION_MARK_DONE}(fg=false),${ACTION_SNOOZE_15M}(fg=false)`
    ]);
    assert.ok(registeredListener);

    // Trigger SNOOZE_15M from notification shade
    const beforeSnooze = Date.now();
    registeredListener!({
      actionId: ACTION_SNOOZE_15M,
      notification: { id: tasks[0].notificationId!, extra: { taskId: "td_1", taskTitle: "Take class" } }
    });

    assert.equal(tasks[0].completed, false);
    const snoozedMs = Date.parse(tasks[0].dueDate!);
    assert.ok(snoozedMs >= beforeSnooze + SNOOZE_DURATION_MS - 1000);
    assert.equal(scheduledNotifs.length, 1);
    assert.equal(scheduledNotifs[0].id, tasks[0].notificationId);
    assert.equal(scheduledNotifs[0].channelId, REMINDER_CHANNEL_ID);
    assert.equal(scheduledNotifs[0].actionTypeId, TASK_ACTION_TYPE_ID);

    // Trigger MARK_DONE from notification shade
    registeredListener!({
      actionId: ACTION_MARK_DONE,
      notification: { id: tasks[0].notificationId!, extra: { taskId: "td_1", taskTitle: "Take class" } }
    });

    assert.equal(tasks[0].completed, true);
    assert.deepEqual(removedDelivered, [tasks[0].notificationId!]);

    cleanup();
    assert.equal(listenerRemoved, true);
  });

  it("uses ColdStartBridge cleanly when running inside native Android WebView", async () => {
    const synced: string[] = [];
    const cancelled: number[] = [];
    const dismissed: number[] = [];
    let syncedFromNative = 0;

    (globalThis as Record<string, unknown>).window = {
      ColdStartBridge: {
        hasNotificationPermission: () => true,
        syncTaskReminders: (json: string) => synced.push(json),
        cancelTaskReminder: (id: number) => cancelled.push(id),
        dismissTaskNotification: (id: number) => dismissed.push(id)
      }
    };

    const service = new NotificationService();
    const cleanup = await service.initialize({
      getTasks: () => [],
      markTaskDone: () => null,
      snoozeTask: () => null,
      syncFromNativeStorage: () => { syncedFromNative += 1; }
    });

    const futureIso = new Date(Date.now() + 300_000).toISOString();
    const notifId = getDeterministicNotificationId("td_android_1");
    service.syncAllTaskReminders([
      { id: "td_android_1", text: "Submit lab report", completed: false, hasReminder: true, dueDate: futureIso, notificationId: notifId },
      { id: "td_done", text: "Already done", completed: true, hasReminder: true, dueDate: futureIso }
    ]);

    assert.equal(synced.length, 1);
    const parsedSynced = JSON.parse(synced[0]);
    assert.equal(parsedSynced.length, 1);
    assert.equal(parsedSynced[0].id, "td_android_1");
    assert.equal(parsedSynced[0].notificationId, notifId);

    service.handleActionPerformed({
      actionId: ACTION_MARK_DONE,
      taskId: "td_android_1",
      notificationId: notifId,
      handledByNative: true
    });
    assert.equal(syncedFromNative, 1);
    assert.deepEqual(dismissed, [notifId]);

    service.cancelTaskReminder("td_android_1", notifId);
    assert.deepEqual(cancelled, [notifId]);

    cleanup();
  });

  it("never throws on web/desktop environments without Capacitor or native bridge", async () => {
    (globalThis as Record<string, unknown>).window = {};
    const service = new NotificationService();
    const cleanup = await service.initialize({
      getTasks: () => [],
      markTaskDone: () => null,
      snoozeTask: () => null
    });
    assert.equal(await service.ensurePermissions(), "unsupported");
    service.cancelTaskReminder("td_web_1");
    cleanup();
  });
});
