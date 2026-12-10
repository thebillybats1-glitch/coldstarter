const CACHE_NAME = "coldstart-v17";
const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./sync.js",
  "./smartTaskParser.js",
  "./notificationService.js",
  "./pomodoro.js",
  "./app.js",
  "./manifest.json",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.pathname.includes("/auth/v1/") || url.pathname.includes("/rest/v1/")) return;
  if (url.pathname.endsWith(".apk")) return;
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    request.mode === "navigate" ||
    url.pathname === "/" ||
    /\.(html|js|css|json)$/i.test(url.pathname);

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(cached => {
            if (cached) return cached;
            if (request.mode === "navigate") {
              return caches.match("./index.html");
            }
            return new Response("Offline", {
              status: 503,
              statusText: "Service Unavailable"
            });
          })
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request)
        .then(response => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => {
          if (request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return new Response("Offline", {
            status: 503,
            statusText: "Service Unavailable"
          });
        });
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const data = event.notification.data || {};

  if (data.openTodos || event.action === "MARK_DONE" || event.action === "SNOOZE_15M") {
    const todoId = typeof data.todoId === "string" ? data.todoId : "";
    const taskTitle = typeof data.taskTitle === "string" ? data.taskTitle : "";
    const notificationId = Number(data.notificationId) || 0;
    const isAction = event.action === "MARK_DONE" || event.action === "SNOOZE_15M";

    const params = new URLSearchParams();
    params.set("tab", "todos");
    if (todoId) params.set("todoId", todoId);
    if (isAction) params.set("todoAction", event.action);
    const targetUrl = new URL(`./index.html?${params.toString()}`, self.location.href).href;

    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
        for (const client of clientList) {
          if (isAction) {
            client.postMessage({
              type: "TODO_NOTIFICATION_ACTION",
              actionId: event.action,
              taskId: todoId,
              taskTitle,
              notificationId
            });
            return;
          }
          if ("focus" in client) {
            client.postMessage({
              type: "TODO_DEEP_LINK",
              openTodos: true,
              todoId
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
    );
    return;
  }

  const autoStart = event.action === "start-now" || Boolean(data.autoStart);
  const task = typeof data.task === "string" ? data.task : "";
  const durationMin = Number(data.durationMin) || 0;
  const reminderId = typeof data.reminderId === "string" ? data.reminderId : "";

  const params = new URLSearchParams();
  params.set("tab", "pomodoro");
  if (task) params.set("task", task);
  if (durationMin > 0) params.set("duration", String(durationMin));
  if (autoStart) params.set("autostart", "1");
  if (reminderId) params.set("reminderId", reminderId);

  const targetUrl = new URL(`./index.html?${params.toString()}`, self.location.href).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.postMessage({
            type: "POMODORO_DEEP_LINK",
            openPomodoro: true,
            task,
            durationMin,
            autoStart,
            reminderId
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
