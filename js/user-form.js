// Чистая логика добавления и удаления учёток: без DOM и без сети.

// Те же пределы, что проверяет сервер.
export const MAX_LOGIN_LENGTH = 64;
export const MAX_PASSWORD_LENGTH = 256;

/** Текст ошибки формы «Добавить учётку» или пустая строка, если запрос можно отправлять. */
export function newUserError({ login, password, repeat }) {
  if (!login.trim()) return "Введите логин";
  if (login.trim().length > MAX_LOGIN_LENGTH) return `Логин должен быть не длиннее ${MAX_LOGIN_LENGTH} символов`;
  if (!password) return "Введите пароль";
  if (password.length > MAX_PASSWORD_LENGTH) return `Пароль должен быть не длиннее ${MAX_PASSWORD_LENGTH} символов`;
  if (password !== repeat) return "Пароли не совпадают";
  return "";
}

export function deleteConfirmText(login) {
  return `Удалить учётку ${login}? Его устройства перестанут получать уведомления.`;
}
