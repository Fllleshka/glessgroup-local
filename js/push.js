// Чистая логика уведомлений Web Push: без DOM и без сети.

/** Открытый ключ VAPID (base64url) в байты для pushManager.subscribe. */
export function urlBase64ToUint8Array(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** Оформлена ли подписка на этот же ключ. Браузер может не отдавать ключ — тогда считаем, что да. */
export function sameKey(subscriptionKey, serverKey) {
  if (!subscriptionKey) return true;
  const bytes = new Uint8Array(subscriptionKey);
  return bytes.length === serverKey.length && bytes.every((byte, i) => byte === serverKey[i]);
}

/**
 * Состояние панели уведомлений: "ios-install", "unsupported", "not-configured",
 * "denied", "subscribed" или "off".
 */
export function pushState({ supported, standalone, isIOS, permission, hasSubscription, configured }) {
  // На iPhone уведомления есть только у приложения с экрана «Домой».
  if (!supported) return isIOS && !standalone ? "ios-install" : "unsupported";
  if (!configured) return "not-configured";
  if (permission === "denied") return "denied";
  return permission === "granted" && hasSubscription ? "subscribed" : "off";
}

const TEXTS = {
  "ios-install": "Уведомления работают в приложении на экране «Домой»",
  unsupported: "Этот браузер не поддерживает уведомления",
  "not-configured": "Уведомления пока не настроены на сервере",
  off: "Уведомления на этом устройстве выключены",
  subscribed: "Уведомления включены на этом устройстве",
  denied: "Уведомления запрещены в настройках телефона/браузера",
};

export function pushText(state) {
  return TEXTS[state] ?? "";
}

/** Подсказка, как снять запрет. */
export function deniedHint(isIOS) {
  return isIOS
    ? "Разрешить: Настройки → Уведомления → GlessGroup"
    : "Разрешить: значок замка в адресной строке → Уведомления";
}

/** Текст по ответу POST /push/test. */
export function testResultText({ sent, failed, errors }) {
  const reason = errors?.length ? `: ${errors.join("; ")}` : "";
  if (!sent && failed) return `Не отправлено${reason}`;
  return failed ? `Отправлено: ${sent}, не доставлено: ${failed}${reason}` : `Отправлено: ${sent}`;
}

/** Текст ошибки запроса: сначала пояснение сервера, потом общее сообщение ApiError. */
export function pushErrorText(error) {
  if (typeof error?.detail === "string" && error.detail) return error.detail;
  // message есть и у ошибок браузера, но они по-английски: берём только свои (ApiError).
  return error?.name === "Error" && error.message ? error.message : "Попробуйте ещё раз.";
}
