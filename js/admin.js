// Страница admin.html: учётки и кому какие уведомления приходят. Права проверяет сервер (401 и 403).
import { createUser, deleteUser, loadUsers, saveUserPreferences, sendUserTest } from "./api.js";
import { pushErrorText, testResultText } from "./push.js";
import { CATEGORIES } from "./notify-categories.js";
import { NO_DEVICES_HINT, devicesText, normalizePreferences } from "./notify-state.js";
import { createToggles } from "./notify-toggles.js";
import { deleteConfirmText, newUserError } from "./user-form.js";

const state = document.getElementById("admin-state");
const users = document.getElementById("users");
const addForm = document.getElementById("add-user");
const addResult = document.getElementById("add-user-result");
const notice = document.getElementById("users-notice");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Убирает список и показывает вместо него сообщение.
function showState(...nodes) {
  addForm.hidden = true;
  notice.textContent = "";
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

function deleteButton(user, result) {
  const button = element("button", "button danger", "Удалить");
  button.type = "button";
  button.addEventListener("click", async () => {
    if (!window.confirm(deleteConfirmText(user.login))) return;
    button.disabled = true;
    result.textContent = "Удаляю…";
    try {
      await deleteUser(user.login);
    } catch (error) {
      console.warn(error);
      if (!accessError(error)) result.textContent = pushErrorText(error);
      button.disabled = false;
      return;
    }
    await load({ quiet: true });
    if (!users.hidden) notice.textContent = `Учётка ${user.login} удалена`;
  });
  return button;
}

function userCard(user, index) {
  const card = element("section", "card user-card");
  card.setAttribute("aria-label", user.login);

  const info = element("div", "user-info");
  info.append(element("h2", "user-name", user.login));
  if (user.is_admin) info.append(element("span", "admin-badge", "Администратор"));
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
  actions.append(button);
  if (!user.is_admin) actions.append(deleteButton(user, result));
  actions.append(result);

  card.append(info, toggles, actions);
  return card;
}

// quiet — обновление после добавления или удаления: список не прячется на время загрузки.
async function load({ quiet = false } = {}) {
  if (!quiet) showState(element("p", "", "Загрузка…"));
  try {
    const list = await loadUsers();
    users.replaceChildren(headRow(), ...list.map(userCard));
    users.hidden = false;
    addForm.hidden = false;
    state.hidden = true;
  } catch (error) {
    console.warn(error);
    if (accessError(error)) return;
    const retry = element("button", "button", "Повторить");
    retry.type = "button";
    retry.addEventListener("click", () => load());
    showState(element("p", "", `Не удалось загрузить пользователей. ${pushErrorText(error)}`), retry);
  }
}

addForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { login, password, repeat } = addForm.elements;
  const problem = newUserError({ login: login.value, password: password.value, repeat: repeat.value });
  addResult.classList.toggle("login-error", Boolean(problem));
  addResult.textContent = problem;
  if (problem) return;

  const button = addForm.querySelector("button");
  button.disabled = true;
  notice.textContent = "";
  addResult.textContent = "Добавляю…";
  try {
    const user = await createUser(login.value.trim(), password.value);
    addForm.reset();
    addResult.textContent = `Учётка ${user.login} добавлена`;
    await load({ quiet: true });
  } catch (error) {
    console.warn(error);
    if (!accessError(error)) {
      addResult.classList.add("login-error");
      addResult.textContent = pushErrorText(error);
    }
  } finally {
    button.disabled = false;
  }
});

load();
