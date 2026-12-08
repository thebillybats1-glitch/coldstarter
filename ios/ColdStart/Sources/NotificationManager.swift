import Foundation
import UserNotifications

extension Notification.Name {
    static let coldStartDeepLink = Notification.Name("coldStartDeepLink")
    static let coldStartPermissionChanged = Notification.Name("coldStartPermissionChanged")
}

private struct NativeReminderItem: Decodable {
    let id: String
    let task: String
    let durationMin: Int
    let hour: Int
    let minute: Int
    let daysMask: Int
}

final class NotificationManager: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NotificationManager()

    static let reminderCategoryId = "COLDSTART_REMINDER"
    static let startNowActionId = "START_NOW"
    static let sessionEndRequestId = "coldstart_session_end"
    static let reminderPrefix = "coldstart_rem_"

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
        center.setNotificationCategories([category])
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
        var payload: [String: Any] = ["openPomodoro": true]
        if let task = info["task"] as? String, !task.isEmpty {
            payload["task"] = task
            payload["durationMin"] = info["durationMin"] as? Int ?? 25
            payload["autoStart"] = (response.actionIdentifier == Self.startNowActionId)
            if let rid = info["reminderId"] as? String {
                payload["reminderId"] = rid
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
