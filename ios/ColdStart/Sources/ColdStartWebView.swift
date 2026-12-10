import SwiftUI
import WebKit

private let kColdStartStateKey = "coldstart_state"

struct ColdStartWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: "coldstart")

        let initialState = UserDefaults.standard.string(forKey: kColdStartStateKey) ?? ""
        let initialPerm = NotificationManager.shared.hasPermission
        let initialLaunch = NotificationManager.shared.consumePendingLaunch()

        let bootstrapJs = Self.makeBridgeScript(
            initialState: initialState,
            hasPermission: initialPerm,
            pendingLaunch: initialLaunch
        )
        let userScript = WKUserScript(source: bootstrapJs, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        contentController.addUserScript(userScript)

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false

        context.coordinator.attach(webView: webView)

        if let indexUrl = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www") {
            let wwwDir = indexUrl.deletingLastPathComponent()
            webView.loadFileURL(indexUrl, allowingReadAccessTo: wwwDir)
        }

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    private static func jsStringLiteral(_ value: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [value]),
              let arrStr = String(data: data, encoding: .utf8),
              arrStr.count >= 2 else {
            return "\"\""
        }
        return String(arrStr.dropFirst().dropLast())
    }

    private static func makeBridgeScript(initialState: String, hasPermission: Bool, pendingLaunch: String) -> String {
        let stateLit = jsStringLiteral(initialState)
        let launchLit = jsStringLiteral(pendingLaunch)
        let permLit = hasPermission ? "true" : "false"
        return """
        (function() {
          var _state = \(stateLit);
          var _hasPerm = \(permLit);
          var _pendingLaunch = \(launchLit);
          function post(action, payload) {
            try {
              window.webkit.messageHandlers.coldstart.postMessage(Object.assign({ action: action }, payload || {}));
            } catch (_) {}
          }
          window.__coldstartSetPermission = function(granted) {
            _hasPerm = Boolean(granted);
          };
          window.__coldstartPushLaunch = function(jsonStr) {
            _pendingLaunch = String(jsonStr || "");
            if (window.ColdStartApp && typeof window.ColdStartApp.checkNativeLaunch === "function") {
              window.ColdStartApp.checkNativeLaunch();
            }
            if (window.ColdStartPomodoro && typeof window.ColdStartPomodoro.checkNativeLaunch === "function") {
              window.ColdStartPomodoro.checkNativeLaunch();
            }
          };
          window.ColdStartBridge = {
            platform: "ios",
            load: function() { return _state; },
            save: function(raw) {
              _state = String(raw || "");
              post("save", { raw: _state });
            },
            hasNotificationPermission: function() { return _hasPerm; },
            requestNotificationPermission: function() {
              post("requestNotificationPermission");
              return _hasPerm ? "granted" : "prompted";
            },
            syncReminders: function(json) {
              post("syncReminders", { json: String(json || "[]") });
            },
            syncTaskReminders: function(json) {
              post("syncTaskReminders", { json: String(json || "[]") });
            },
            scheduleTaskReminder: function(notifId, taskId, title, triggerAtMs) {
              post("scheduleTaskReminder", {
                notificationId: Number(notifId) || 0,
                id: String(taskId || ""),
                title: String(title || "Task Reminder"),
                triggerAtMs: Number(triggerAtMs) || 0
              });
            },
            cancelTaskReminder: function(notifId) {
              post("cancelTaskReminder", { notificationId: Number(notifId) || 0 });
            },
            dismissTaskNotification: function(notifId) {
              post("dismissTaskNotification", { notificationId: Number(notifId) || 0 });
            },
            scheduleSessionEnd: function(task, triggerAtMs, breakMin) {
              post("scheduleSessionEnd", {
                task: String(task || "Pomodoro"),
                triggerAtMs: Number(triggerAtMs) || 0,
                breakMin: Number(breakMin) || 5
              });
            },
            cancelSessionEnd: function() {
              post("cancelSessionEnd");
            },
            showNotification: function(title, body, task, durationMin) {
              post("showNotification", {
                title: String(title || "ColdStarter"),
                body: String(body || ""),
                task: String(task || ""),
                durationMin: Number(durationMin) || 0
              });
            },
            consumePendingLaunch: function() {
              var out = _pendingLaunch;
              _pendingLaunch = "";
              return out;
            }
          };
        })();
        """
    }

    final class Coordinator: NSObject, WKScriptMessageHandler {
        private weak var webView: WKWebView?
        private var observers: [NSObjectProtocol] = []

        func attach(webView: WKWebView) {
            self.webView = webView
            let deepLinkObs = NotificationCenter.default.addObserver(
                forName: .coldStartDeepLink,
                object: nil,
                queue: .main
            ) { [weak self] note in
                guard let json = note.object as? String else { return }
                let lit = ColdStartWebView.jsStringLiteral(json)
                self?.webView?.evaluateJavaScript("window.__coldstartPushLaunch && window.__coldstartPushLaunch(\(lit))", completionHandler: nil)
            }
            let permObs = NotificationCenter.default.addObserver(
                forName: .coldStartPermissionChanged,
                object: nil,
                queue: .main
            ) { [weak self] note in
                let granted = (note.object as? Bool) ?? false
                self?.webView?.evaluateJavaScript("window.__coldstartSetPermission && window.__coldstartSetPermission(\(granted ? "true" : "false"))", completionHandler: nil)
            }
            let taskActObs = NotificationCenter.default.addObserver(
                forName: .coldStartTaskAction,
                object: nil,
                queue: .main
            ) { [weak self] note in
                guard let json = note.object as? String else { return }
                let latestState = UserDefaults.standard.string(forKey: kColdStartStateKey) ?? ""
                let stateLit = ColdStartWebView.jsStringLiteral(latestState)
                let lit = ColdStartWebView.jsStringLiteral(json)
                self?.webView?.evaluateJavaScript(
                    "if(window.ColdStartBridge){window.ColdStartBridge.load=function(){return \(stateLit);};} window.ColdStartNotifications && window.ColdStartNotifications.handleNativeAction && window.ColdStartNotifications.handleNativeAction(\(lit))",
                    completionHandler: nil
                )
            }
            observers = [deepLinkObs, permObs, taskActObs]
        }

        deinit {
            for obs in observers {
                NotificationCenter.default.removeObserver(obs)
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "coldstart",
                  let body = message.body as? [String: Any],
                  let action = body["action"] as? String else {
                return
            }

            switch action {
            case "save":
                if let raw = body["raw"] as? String {
                    UserDefaults.standard.set(raw, forKey: kColdStartStateKey)
                }
            case "requestNotificationPermission":
                NotificationManager.shared.requestPermission()
            case "syncReminders":
                if let json = body["json"] as? String {
                    NotificationManager.shared.syncReminders(jsonString: json)
                }
            case "syncTaskReminders":
                if let json = body["json"] as? String {
                    NotificationManager.shared.syncTaskReminders(jsonString: json)
                }
            case "scheduleTaskReminder":
                let notifId = body["notificationId"] as? Int ?? 0
                let taskId = body["id"] as? String ?? ""
                let title = body["title"] as? String ?? "Task Reminder"
                let triggerAtMs = body["triggerAtMs"] as? Double ?? 0
                NotificationManager.shared.scheduleTaskReminder(notificationId: notifId, taskId: taskId, title: title, triggerAtMs: triggerAtMs)
            case "cancelTaskReminder":
                let notifId = body["notificationId"] as? Int ?? 0
                NotificationManager.shared.cancelTaskReminder(notificationId: notifId)
            case "dismissTaskNotification":
                let notifId = body["notificationId"] as? Int ?? 0
                NotificationManager.shared.dismissTaskNotification(notificationId: notifId)
            case "scheduleSessionEnd":
                let task = body["task"] as? String ?? "Pomodoro"
                let triggerAtMs = body["triggerAtMs"] as? Double ?? 0
                let breakMin = body["breakMin"] as? Int ?? 5
                NotificationManager.shared.scheduleSessionEnd(taskName: task, triggerAtMs: triggerAtMs, breakMin: breakMin)
            case "cancelSessionEnd":
                NotificationManager.shared.cancelSessionEnd()
            case "showNotification":
                let title = body["title"] as? String ?? "ColdStarter"
                let bodyText = body["body"] as? String ?? ""
                let task = body["task"] as? String ?? ""
                let durationMin = body["durationMin"] as? Int ?? 0
                NotificationManager.shared.showCustomNotification(title: title, body: bodyText, task: task, durationMin: durationMin)
            default:
                break
            }
        }
    }
}
