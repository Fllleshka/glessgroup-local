// Страница admin.html: кому какие уведомления приходят. Права проверяет сервер (401 и 403).
import { loadUsers, saveUserPreferences, sendUserTest } from "./api.js";
import { pushErrorText, testResultText } from "./push.js";
import { CATEGORIES } from "./notify-categories.js";
import { NO_DEVICES_HINT, devicesText, normalizePreferences } from "./notify-state.js";
import { createToggles } from "./notify-toggles.js";

const state = document.getElementById("admin-state");
const users = document.getElementById("users");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Убирает список и показывает вместо него сообщение.
function showState(...nodes) {
  users.hidden = true;
  users.replaceChildren();
  state.replaceChildren(...nodes);
  state.hidden = false;
}

// Конец сессии или нет прав — показываем это вместо списка и возвращаем true.
function accessError(error) {
  if (error.status === 401) {
    const link = element("a", "", "Открыть панель");
    link.href = "/";
    showState(element("p", "", "Войдите в панель"), link);
    return true;
  }
  if (error.status === 403) {
    showState(element("p", "", "Нужны права администратора"));
    return true;
  }
  return false;
}

// Шапка таблицы на широком экране; для скринридера у каждого переключателя своё название.
function headRow() {
  const row = element("div", "users-head");
  row.setAttribute("aria-hidden", "true");
  const names = element("div", "users-head-categories");
  for (const { label, hint } of CATEGORIES) {
    const cell = element("div");
    cell.append(element("span", "switch-label", label), element("span", "switch-hint", hint));
    names.append(cell);
  }
  row.append(element("div", "", "Пользователь"), names, element("div"));
  return row;
}

function userCard(user, index) {
  const card = element("section", "card user-card");
  card.setAttribute("aria-label", user.login);

  const info = element("div", "user-info");
  info.append(element("h2", "user-name", user.login));
  if (user.is_admin) info.append(element("span", "admin-badge", "админ"));
  info.append(element("p", "muted", devicesText(user.devices)));
  if (!user.devices) info.append(element("p", "muted", NO_DEVICES_HINT));

  const toggles = createToggles({
    idPrefix: `user-${index}`,
    preferences: normalizePreferences(user.preferences),
    save: async (key, value) => (await saveUserPreferences(user.login, { [key]: value })).preferences,
    onError: accessError,
  });

  const actions = element("div", "user-actions");
  const button = element("button", "button", "Проверить");
  button.type = "button";
  const result = element("p", "user-result");
  result.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    button.disabled = true;
    result.textContent = "Отправляю…";
    try {
      result.textContent = testResultText(await sendUserTest(user.login));
    } catch (error) {
      console.warn(error);
      if (!accessError(error)) result.textContent = pushErrorText(error);
    } finally {
      button.disabled = false;
    }
  });
  actions.append(button, result);

  card.append(info, toggles, actions);
  return card;
}

async function load() {
  showState(element("p", "", "Загрузка…"));
  try {
    const list = await loadUsers();
    users.replaceChildren(headRow(), ...list.map(userCard));
    users.hidden = false;
    state.hidden = true;
  } catch (error) {
    console.warn(error);
    if (accessError(error)) return;
    const retry = element("button", "button", "Повторить");
    retry.type = "button";
    retry.addEventListener("click", load);
    showState(element("p", "", `Не удалось загрузить пользователей. ${pushErrorText(error)}`), retry);
  }
}

load();
