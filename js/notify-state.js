// Чистая логика настроек уведомлений: без DOM и без сети.
import { CATEGORIES } from "./notify-categories.js";

export const NONE_ENABLED_TEXT = "Выберите, о чём присылать уведомления";
export const NO_DEVICES_TEXT = "нет подписанных устройств";
export const NO_DEVICES_HINT = "уведомления включаются на телефоне пользователя: Уведомления → Включить";

/** Ровно четыре настройки; всё, что сервер не прислал как true, выключено. */
export function normalizePreferences(source) {
  return Object.fromEntries(CATEGORIES.map(({ key }) => [key, source?.[key] === true]));
}

export function noneEnabled(preferences) {
  return CATEGORIES.every(({ key }) => !preferences[key]);
}

/** Новое значение одной настройки; прежний объект не меняется. */
export function withPreference(preferences, key, value) {
  return { ...preferences, [key]: value };
}

/**
 * Итог сохранения одной настройки. response — настройки из ответа сервера или null при ошибке
 * (тогда откат к previous). Остальные ключи не трогаем: они могут сохраняться в это же время.
 */
export function settlePreference(preferences, key, previous, response) {
  if (!response) return withPreference(preferences, key, previous);
  const saved = response[key];
  return typeof saved === "boolean" ? withPreference(preferences, key, saved) : preferences;
}

export function devicesText(count) {
  return count > 0 ? `Устройств: ${count}` : NO_DEVICES_TEXT;
}
