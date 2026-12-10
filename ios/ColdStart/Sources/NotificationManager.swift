import Foundation
import UserNotifications

extension Notification.Name {
    static let coldStartDeepLink = Notification.Name("coldStartDeepLink")
    static let coldStartPermissionChanged = Notification.Name("coldStartPermissionChanged")
    static let coldStartTaskAction = Notification.Name("coldStartTaskAction")
}

private struct NativeReminderItem: Decodable {
    let id: String
    let task: String
    let durationMin: Int
    let hour: Int
    let minute: Int
    let daysMask: Int
}

private struct NativeTaskReminderItem: Decodable {
    let id: String
    let notificationId: Int
    let title: String
    let triggerAtMs: Double
}

final class NotificationManager: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NotificationManager()

    static let reminderCategoryId = "COLDSTART_REMINDER"
    static let startNowActionId = "START_NOW"
    static let taskReminderCategoryId = "COLDSTART_TASK_REMINDER"
    static let markDoneActionId = "MARK_DONE"
    static let snooze15mActionId = "SNOOZE_15M"
    static let sessionEndRequestId = "coldstart_session_end"
    static let reminderPrefix = "coldstart_rem_"
    static let taskReminderPrefix = "coldstart_todo_"
    static let stateStorageKey = "coldstart_state"

    private(set) var hasPermission: Bool = false
    private(set) var pendingLaunchJson: String = ""

    private override init() {
        super.init()
    }

    func configure() {
        let center = UNUserNotificationCenter.current()
        center.delegate = self

        let startAction = UNNotificationAction(
            identifier: Self.startNowActionId,
            title: "Start Now",
            options: [.foreground]
        )
        let category = UNNotificationCategory(
            identifier: Self.reminderCategoryId,
            actions: [startAction],
            intentIdentifiers: [],
            options: []
        )

        let markDoneAction = UNNotificationAction(
            identifier: Self.markDoneActionId,
            title: "Mark Done",
            options: []
        )
        let snoozeAction = UNNotificationAction(
            identifier: Self.snooze15mActionId,
            title: "Snooze 15m",
            options: []
        )
        let taskCategory = UNNotificationCategory(
            identifier: Self.taskReminderCategoryId,
            actions: [markDoneAction, snoozeAction],
            intentIdentifiers: [],
            options: []
        )
        center.setNotificationCategories([category, taskCategory])
        refreshPermissionStatus()
    }

    func refreshPermissionStatus() {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let granted = settings.authorizationStatus == .authorized
                || settings.authorizationStatus == .provisional
                || settings.authorizationStatus == .ephemeral
            DispatchQueue.main.async {
                self.hasPermission = granted
                NotificationCenter.default.post(name: .coldStartPermissionChanged, object: granted)
            }
        }
    }

    func requestPermission() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            DispatchQueue.main.async {
                self.hasPermission = granted
                NotificationCenter.default.post(name: .coldStartPermissionChanged, object: granted)
            }
        }
    }

    func consumePendingLaunch() -> String {
        let out = pendingLaunchJson
        pendingLaunchJson = ""
        return out
    }

    func syncReminders(jsonString: String) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { requests in
            let oldIds = requests
                .map(\.identifier)
                .filter { $0.hasPrefix(Self.reminderPrefix) }
            if !oldIds.isEmpty {
                center.removePendingNotificationRequests(withIdentifiers: oldIds)
            }

            guard let data = jsonString.data(using: .utf8),
                  let items = try? JSONDecoder().decode([NativeReminderItem].self, from: data) else {
                return
            }

            for item in items {
                let task = item.task.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Focus" : item.task
                let mask = item.daysMask == 0 ? 127 : item.daysMask

                for jsDay in 0..<7 {
                    guard (mask & (1 << jsDay)) != 0 else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = "Time to \(task)!"
                    content.body = "Stay consistent — tap to start your \(item.durationMin)-minute Pomodoro session."
                    content.sound = .default
                    content.categoryIdentifier = Self.reminderCategoryId
                    content.userInfo = [
                        "task": task,
                        "durationMin": item.durationMin,
                        "reminderId": item.id
                    ]

                    var comps = DateComponents()
                    comps.hour = item.hour
                    comps.minute = item.minute
                    comps.weekday = jsDay + 1 // iOS Calendar weekday: 1 = Sunday .. 7 = Saturday

                    let trigger = UNCalendarNotificationTrigger(dateMatching: comps, repeats: true)
                    let reqId = "\(Self.reminderPrefix)\(item.id)_\(jsDay)"
                    let request = UNNotificationRequest(identifier: reqId, content: content, trigger: trigger)
                    center.add(request)
                }
            }
        }
    }

    func scheduleSessionEnd(taskName: String, triggerAtMs: Double, breakMin: Int) {
        cancelSessionEnd()
        let seconds = max(1.0, (triggerAtMs / 1000.0) - Date().timeIntervalSince1970)
        let titleTask = taskName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Pomodoro" : taskName

        let content = UNMutableNotificationContent()
        content.title = "\(titleTask) session complete!"
        content.body = "Take a \(breakMin)-minute break."
        content.sound = .default
        content.userInfo = ["openPomodoro": true]

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
        let request = UNNotificationRequest(identifier: Self.sessionEndRequestId, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request)
    }

    func cancelSessionEnd() {
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [Self.sessionEndRequestId])
    }

    func syncTaskReminders(jsonString: String) {
        let center = UNUserNotificationCenter.current()
        center.getPendingNotificationRequests { requests in
            let oldIds = requests
                .map(\.identifier)
                .filter { $0.hasPrefix(Self.taskReminderPrefix) }
            if !oldIds.isEmpty {
                center.removePendingNotificationRequests(withIdentifiers: oldIds)
            }

            guard let data = jsonString.data(using: .utf8),
                  let items = try? JSONDecoder().decode([NativeTaskReminderItem].self, from: data) else {
                return
            }

            for item in items {
                self.scheduleTaskReminder(
                    notificationId: item.notificationId,
                    taskId: item.id,
                    title: item.title,
                    triggerAtMs: item.triggerAtMs
                )
            }
        }
    }

    func scheduleTaskReminder(notificationId: Int, taskId: String, title: String, triggerAtMs: Double) {
        guard notificationId > 0 else { return }
        let seconds = (triggerAtMs / 1000.0) - Date().timeIntervalSince1970
        guard seconds > 1.0 else { return }

        let cleanTitle = title.trimmingCharacters(in: .whitespacesAndNewlines)
        let content = UNMutableNotificationContent()
        content.title = "Task Reminder"
        content.body = cleanTitle.isEmpty ? "You have a scheduled task" : cleanTitle
        content.sound = .default
        content.categoryIdentifier = Self.taskReminderCategoryId
        content.userInfo = [
            "openTodos": true,
            "todoId": taskId,
            "taskTitle": cleanTitle,
            "notificationId": notificationId
        ]

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
        let reqId = "\(Self.taskReminderPrefix)\(notificationId)"
        let request = UNNotificationRequest(identifier: reqId, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request)
    }

    func cancelTaskReminder(notificationId: Int) {
        guard notificationId > 0 else { return }
        let reqId = "\(Self.taskReminderPrefix)\(notificationId)"
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [reqId])
        UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [reqId])
    }

    func dismissTaskNotification(notificationId: Int) {
        guard notificationId > 0 else { return }
        let reqId = "\(Self.taskReminderPrefix)\(notificationId)"
        UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: [reqId])
    }

    private func mutatePersistedTask(todoId: String, mutate: (inout [String: Any]) -> Void) {
        guard !todoId.isEmpty,
              let raw = UserDefaults.standard.string(forKey: Self.stateStorageKey),
              let data = raw.data(using: .utf8),
              var root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              var todos = root["todos"] as? [[String: Any]] else {
            return
        }
        var changed = false
        for idx in todos.indices {
            if (todos[idx]["id"] as? String) == todoId {
                mutate(&todos[idx])
                changed = true
                break
            }
        }
        guard changed else { return }
        root["todos"] = todos
        if let updated = try? JSONSerialization.data(withJSONObject: root),
           let updatedStr = String(data: updated, encoding: .utf8) {
            UserDefaults.standard.set(updatedStr, forKey: Self.stateStorageKey)
        }
    }

    private func handleBackgroundTaskAction(actionId: String, info: [AnyHashable: Any]) {
        guard let todoId = info["todoId"] as? String, !todoId.isEmpty else { return }
        let notifId = info["notificationId"] as? Int ?? 0
        let taskTitle = info["taskTitle"] as? String ?? "Task Reminder"
        let nowMs = Int64(Date().timeIntervalSince1970 * 1000.0)

        if actionId == Self.markDoneActionId {
            cancelTaskReminder(notificationId: notifId)
            mutatePersistedTask(todoId: todoId) { item in
                item["completed"] = true
                item["completedAt"] = nowMs
                item["updatedAt"] = nowMs
            }
            postTaskActionEvent(["actionId": actionId, "taskId": todoId, "notificationId": notifId, "snoozedUntilMs": 0])
            return
        }

        if actionId == Self.snooze15mActionId {
            dismissTaskNotification(notificationId: notifId)
            let snoozedDate = Date().addingTimeInterval(15 * 60)
            let snoozedMs = snoozedDate.timeIntervalSince1970 * 1000.0
            let isoFormatter = ISO8601DateFormatter()
            isoFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            let isoStr = isoFormatter.string(from: snoozedDate)

            let dueFormatter = DateFormatter()
            dueFormatter.locale = Locale(identifier: "en_US_POSIX")
            dueFormatter.dateFormat = "yyyy-MM-dd"
            let dueStr = dueFormatter.string(from: snoozedDate)

            mutatePersistedTask(todoId: todoId) { item in
                item["dueDate"] = isoStr
                item["due"] = dueStr
                item["hasReminder"] = true
                item["completed"] = false
                item["completedAt"] = NSNull()
                if notifId > 0 {
                    item["notificationId"] = notifId
                }
                item["updatedAt"] = nowMs
            }

            if notifId > 0 {
                scheduleTaskReminder(notificationId: notifId, taskId: todoId, title: taskTitle, triggerAtMs: snoozedMs)
            }
            postTaskActionEvent([
                "actionId": actionId,
                "taskId": todoId,
                "notificationId": notifId,
                "snoozedUntilMs": Int64(snoozedMs)
            ])
        }
    }

    private func postTaskActionEvent(_ payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else {
            return
        }
        DispatchQueue.main.async {
            NotificationCenter.default.post(name: .coldStartTaskAction, object: json)
        }
    }

    func showCustomNotification(title: String, body: String, task: String, durationMin: Int) {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        var info: [String: Any] = ["openPomodoro": true]
        if !task.isEmpty {
            info["task"] = task
            info["durationMin"] = durationMin
        }
        content.userInfo = info

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 0.2, repeats: false)
        let request = UNNotificationRequest(identifier: "coldstart_custom_\(UUID().uuidString)", content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request)
    }

    // MARK: - UNUserNotificationCenterDelegate

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound, .list])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let info = response.notification.request.content.userInfo
        if response.actionIdentifier == Self.markDoneActionId || response.actionIdentifier == Self.snooze15mActionId {
            handleBackgroundTaskAction(actionId: response.actionIdentifier, info: info)
            completionHandler()
            return
        }

        var payload: [String: Any]
        if let openTodos = info["openTodos"] as? Bool, openTodos {
            payload = ["openTodos": true]
            if let todoId = info["todoId"] as? String, !todoId.isEmpty {
                payload["todoId"] = todoId
            }
        } else {
            payload = ["openPomodoro": true]
            if let task = info["task"] as? String, !task.isEmpty {
                payload["task"] = task
                payload["durationMin"] = info["durationMin"] as? Int ?? 25
                payload["autoStart"] = (response.actionIdentifier == Self.startNowActionId)
                if let rid = info["reminderId"] as? String {
                    payload["reminderId"] = rid
                }
            }
        }

        if let data = try? JSONSerialization.data(withJSONObject: payload),
           let json = String(data: data, encoding: .utf8) {
            DispatchQueue.main.async {
                self.pendingLaunchJson = json
                NotificationCenter.default.post(name: .coldStartDeepLink, object: json)
            }
        }
        completionHandler()
    }
}
