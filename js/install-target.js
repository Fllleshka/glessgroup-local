// Определение платформы для ссылки «Установить на телефон». Только чистые функции.

/** "ios", "android" или null, если по браузеру не понять (компьютер). */
export function installTarget(userAgent, maxTouchPoints = 0) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  // iPadOS по умолчанию представляется как Mac, отличается только сенсорным экраном.
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return "ios";
  if (/Android/.test(userAgent)) return "android";
  return null;
}

const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;
export const DISMISS_KEY = "gless-install-banner-dismissed";

/** Показывать ли баннер. dismissedAt — что лежит в localStorage (строка с мс или null). */
export function showInstallBanner({ standalone, dismissedAt, now }) {
  if (standalone) return false;
  const at = Number(dismissedAt);
  // Пусто, мусор или время из будущего (часы переводили) — считаем, что не закрывали.
  if (!(at > 0) || at > now) return true;
  return now - at >= DISMISS_MS;
}

/** Открыто ли как установленное приложение. */
export function isStandalone(win) {
  return win.matchMedia("(display-mode: standalone)").matches || win.navigator.standalone === true;
}
