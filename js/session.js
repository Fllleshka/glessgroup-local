// Чистая логика входа: без DOM и без сети.

export const NETWORK_ERROR_TEXT = "Нет связи с сервером, попробуйте ещё раз";
export const BAD_PASSWORD_TEXT = "Неверный логин или пароль";
export const NO_SESSION_TEXT = "Вход выполнен, но сервер не сохранил сессию. Проверьте, разрешены ли cookie.";

// Пример включён в настройках или принудительно через ?sample=1 / ?sample=errors.
export function isSampleMode(search, useSample) {
  const value = new URLSearchParams(search).get("sample");
  return useSample || value === "1" || value === "errors";
}

// Что показать после запроса дашборда. result: {ok: true} или ошибка с полем status.
export function nextView(result) {
  if (result.ok) return "dashboard";
  return result.status === 401 ? "login" : "error";
}

// Текст ошибки под формой входа. Без status — ответа от сервера не было.
export function loginErrorText({ status, detail }) {
  if (!status) return NETWORK_ERROR_TEXT;
  if (typeof detail === "string" && detail) return detail;
  return status === 401 ? BAD_PASSWORD_TEXT : `Сервер ответил ошибкой ${status}.`;
}
