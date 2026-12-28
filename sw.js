// Service worker: установка на телефон и открытие панели без связи.
// Версия приходит в адресе (sw.js?v=1.42): после деплоя адрес меняется, ставится новый кэш.

const PREFIX = "gless-shell-";
const CACHE = PREFIX + (new URL(self.location.href).searchParams.get("v") || "dev");

// Оболочка приложения — только свои файлы. Данных панели здесь нет.
const SHELL = [
  "./",
  "index.html",
  "admin.html",
  "install/ios.html",
  "install/android.html",
  "css/install.css",
  "js/install.js",
  "js/install-target.js",
  "manifest.webmanifest",
  "css/dashboard.css",
  "js/admin.js",
  "js/api.js",
  "js/app.js",
  "js/config.js",
  "js/format.js",
  "js/notify-categories.js",
  "js/notify-state.js",
  "js/notify-toggles.js",
  "js/offline.js",
  "js/push.js",
  "js/push-panel.js",
  "js/pull-refresh.js",
  "js/render.js",
  "js/session.js",
  "js/toolbar.js",
  "js/user-form.js",
  "icons/favicon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
];
const SHELL_URLS = new Set(SHELL.map((path) => new URL(path, self.location.href).href));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // reload — мимо HTTP-кэша браузера, чтобы не положить файлы прошлой версии.
    await cache.addAll([...SHELL_URLS].map((url) => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Сначала сеть: со связью всегда свежие файлы. Кэш — только когда сеть не отвечает.
async function networkFirst(request, key) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    const cached = await caches.match(key, { cacheName: CACHE, ignoreVary: true });
    return cached || Response.error();
  }
  if (response.ok) {
    try {
      const cache = await caches.open(CACHE);
      await cache.put(key, response.clone());
    } catch (error) {
      console.warn(error); // кэш переполнен или недоступен — ответ всё равно отдаём
    }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Чужие адреса, в том числе API с cookie, не перехватываем и не кэшируем.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname; // без ?sample=1 и прочих параметров
  if (!SHELL_URLS.has(key)) return;
  event.respondWith(networkFirst(request, key));
});

// Уведомления Web Push. Подписка принадлежит регистрации с областью "/" и переживает обновления sw.js.
function readPush(data) {
  let message;
  try {
    message = data.json();
  } catch {
    let text = "";
    try {
      text = data.text();
    } catch {
      // Данных нет совсем.
    }
    message = { body: text };
  }
  const text = (value) => (typeof value === "string" ? value : "");
  return {
    title: text(message?.title) || "GlessGroup",
    body: text(message?.body) || "Новое уведомление",
    // Без tag показ с renotify бросает исключение.
    tag: text(message?.tag) || "glessgroup",
    url: text(message?.url) || "/",
  };
}

// Уведомление показываем на любой push: иначе iPhone отзывает подписку.
self.addEventListener("push", (event) => {
  const { title, body, tag, url } = readPush(event.data);
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    data: { url },
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    renotify: true,
  }));
});

async function openFromNotification(path) {
  const url = new URL(path || "/", self.location.origin);
  // Открытую панель переиспользуем только для своих адресов, чужие — в новом окне.
  if (url.origin === self.location.origin) {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find((item) => new URL(item.url).origin === self.location.origin);
    if (client) {
      try {
        const focused = await client.focus();
        if (focused.url !== url.href) await focused.navigate(url.href);
        return;
      } catch (error) {
        console.warn(error); // этим окном service worker не управляет — откроем новое
      }
    }
  }
  await self.clients.openWindow(url.href);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openFromNotification(event.notification.data?.url));
});
