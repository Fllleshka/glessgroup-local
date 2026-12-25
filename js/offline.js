// Последний снимок панели для работы без связи. Без DOM и без сети: хранилище передаётся снаружи.
import { formatDateTime } from "./format.js";
import { nextView } from "./session.js";

export const SNAPSHOT_KEY = "glessgroup.snapshot";

// Хранилище может быть недоступно (частный режим, запрет в настройках) — это не ошибка панели.
export function saveSnapshot(storage, data, sample) {
  if (sample) return;
  try {
    storage.setItem(SNAPSHOT_KEY, JSON.stringify({ generated_at: data.generated_at, data }));
  } catch {
    // Старый снимок не оставляем: он разойдётся с тем, что видели на экране.
    deleteSnapshot(storage);
  }
}

export function readSnapshot(storage) {
  try {
    const snapshot = JSON.parse(storage.getItem(SNAPSHOT_KEY));
    const valid = typeof snapshot?.generated_at === "string"
      && snapshot.data?.generated_at === snapshot.generated_at;
    return valid ? snapshot : null;
  } catch {
    return null;
  }
}

export function deleteSnapshot(storage) {
  try {
    storage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Хранилища нет — значит, и снимка нет.
  }
}

// Что показать после запроса дашборда: "dashboard", "login", "error" или "snapshot".
// error.network — ответа от сервера не было (нет связи или таймаут).
export function viewAfterLoad(result, snapshot, sample) {
  if (sample) return result.ok ? "dashboard" : "error";
  const view = nextView(result);
  return view === "error" && result.network && snapshot ? "snapshot" : view;
}

export function offlineText(generatedAt) {
  return `Нет связи — показаны данные на ${formatDateTime(generatedAt)} (Омск)`;
}

// Версия для sw.js по ответу на version.txt. Нет файла (свой компьютер) — "dev".
// null — ответ непонятный: service worker не трогаем.
export function swVersion(status, text) {
  if (status === 404) return "dev";
  const version = text.trim();
  return status === 200 && /^\d+(\.\d+)+$/.test(version) ? version : null;
}
