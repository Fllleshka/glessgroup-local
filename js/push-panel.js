// Панель «Уведомления»: подписка этого устройства на Web Push.
import { loadPushKey, sendTestPush, subscribePush, unsubscribePush } from "./api.js";
import { installTarget, isStandalone } from "./install-target.js";
import {
  deniedHint, pushErrorText, pushState, pushText, sameKey, testResultText, urlBase64ToUint8Array,
} from "./push.js";

const READY_MS = 10000;
const LOGOUT_MS = 5000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function environment() {
  return {
    supported: "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    standalone: isStandalone(window),
    isIOS: installTarget(navigator.userAgent, navigator.maxTouchPoints) === "ios",
  };
}

// ready не завершается никогда, если service worker не зарегистрировался.
function readyRegistration() {
  return Promise.race([
    navigator.serviceWorker.ready,
    delay(READY_MS).then(() => { throw new Error("Приложение ещё не готово, перезагрузите страницу."); }),
  ]);
}

// Сначала сервер (пока есть cookie), потом браузер. Ошибка сервера отписке не мешает:
// адрес подписки перестанет работать, и сервер удалит его при следующей отправке.
async function removeSubscription(subscription) {
  try {
    await Promise.race([unsubscribePush(subscription.endpoint), delay(LOGOUT_MS)]);
  } catch (error) {
    console.warn(error);
  }
  await subscription.unsubscribe();
}

function sendSubscription(subscription) {
  const { endpoint, keys } = subscription.toJSON();
  return subscribePush({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
}

export function createPushPanel({ button, panel, onUnauthorized }) {
  // Растёт при закрытии сессии: ответы на прежние действия отбрасываются.
  let generation = 0;
  let registration = null;
  let serverKey = null;
  // Незаконченное включение: выход должен дождаться его, чтобы не оставить подписку.
  let pending = null;

  function render(state, { note = "", actions = [] } = {}) {
    const nodes = [element("p", "push-text", pushText(state))];
    if (state === "loading") nodes[0].textContent = "Проверяю уведомления…";
    if (state === "error") nodes[0].textContent = "Не удалось проверить уведомления";
    if (state === "denied") nodes.push(element("p", "muted", deniedHint(environment().isIOS)));
    if (state === "ios-install") {
      const link = element("a", "push-link", "Как установить на iPhone");
      link.href = "install/ios.html";
      nodes.push(link);
    }
    const buttons = {
      off: [["Включить уведомления", enable]],
      subscribed: [["Проверить", test], ["Отключить", disable]],
      error: [["Повторить", check]],
    }[state] ?? actions;
    if (buttons.length) {
      const row = element("div", "push-actions");
      for (const [label, handler] of buttons) {
        const control = element("button", "button", label);
        control.type = "button";
        control.addEventListener("click", handler);
        row.append(control);
      }
      nodes.push(row);
    }
    if (note) nodes.push(element("p", "push-note", note));
    panel.replaceChildren(...nodes);
  }

  function setBusy() {
    for (const control of panel.querySelectorAll("button")) control.disabled = true;
  }

  // Общий разбор ошибок: 401 — на вход, иначе сообщение в панели.
  function fail(error, state, title) {
    console.warn(error);
    if (error.status === 401) onUnauthorized();
    else render(state, { note: `${title} ${pushErrorText(error)}`.trim() });
  }

  // Узнаёт состояние и показывает его.
  async function check() {
    const current = generation;
    const env = environment();
    if (!env.supported) {
      render(pushState({ ...env, permission: "default", hasSubscription: false, configured: true }));
      return;
    }
    render("loading");
    try {
      let configured = true;
      try {
        serverKey = urlBase64ToUint8Array((await loadPushKey()).key);
      } catch (error) {
        if (error.status !== 503) throw error;
        configured = false;
      }
      let subscription = null;
      if (configured) {
        registration = await readyRegistration();
        subscription = await registration.pushManager.getSubscription();
      }
      if (current !== generation) return;
      const state = pushState({
        ...env,
        configured,
        permission: Notification.permission,
        hasSubscription: Boolean(subscription) && sameKey(subscription.options?.applicationServerKey, serverKey),
      });
      // Сервер мог потерять подписку (или вошли под другим логином) — напоминаем о ней.
      if (state === "subscribed") await sendSubscription(subscription);
      if (current === generation) render(state);
    } catch (error) {
      if (current === generation) fail(error, "error", "");
    }
  }

  function enable() {
    const current = generation;
    // Первым делом, прямо в обработчике нажатия: иначе iPhone не покажет запрос.
    const permissionRequest = Notification.requestPermission();
    setBusy();
    pending = (async () => {
      try {
        const permission = await permissionRequest;
        if (current !== generation) return;
        if (permission !== "granted") {
          render(permission === "denied" ? "denied" : "off");
          return;
        }
        let subscription = await registration.pushManager.getSubscription();
        // Ключ на сервере сменили: старая подписка с ним не работает.
        if (subscription && !sameKey(subscription.options?.applicationServerKey, serverKey)) {
          await subscription.unsubscribe();
          subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: serverKey,
        });
        try {
          await sendSubscription(subscription);
        } catch (error) {
          await subscription.unsubscribe(); // сервер не узнал о подписке — не оставляем её
          throw error;
        }
        if (current === generation) render("subscribed");
      } catch (error) {
        if (current === generation) fail(error, "off", "Не удалось включить уведомления.");
      }
    })();
  }

  async function test() {
    const current = generation;
    setBusy();
    try {
      const result = await sendTestPush();
      if (current === generation) render("subscribed", { note: testResultText(result) });
    } catch (error) {
      if (current === generation) fail(error, "subscribed", "");
    }
  }

  async function disable() {
    const current = generation;
    setBusy();
    try {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) await removeSubscription(subscription);
      if (current === generation) render("off");
    } catch (error) {
      if (current === generation) fail(error, "subscribed", "Не удалось отключить уведомления.");
    }
  }

  function reset() {
    generation += 1;
    panel.hidden = true;
    panel.replaceChildren();
    button.setAttribute("aria-expanded", "false");
  }

  button.addEventListener("click", () => {
    if (!panel.hidden) {
      panel.hidden = true;
      button.setAttribute("aria-expanded", "false");
      return;
    }
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    check();
  });

  // Перед выходом: это устройство больше не должно получать уведомления. Выход не блокирует.
  async function beforeLogout() {
    reset();
    try {
      await Promise.race([pending, delay(LOGOUT_MS)]);
      const current = await Promise.race([navigator.serviceWorker?.getRegistration(), delay(LOGOUT_MS)]);
      const subscription = await current?.pushManager?.getSubscription();
      if (subscription) await Promise.race([removeSubscription(subscription), delay(2 * LOGOUT_MS)]);
    } catch (error) {
      console.warn(error);
    }
  }

  return { reset, beforeLogout };
}
