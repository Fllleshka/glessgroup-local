// Точка входа: вход, загрузка, отрисовка, автообновление.
import { SAMPLE, loadDashboard, loadMe, login, logout } from "./api.js";
import { clearDashboard, renderDashboard } from "./render.js";
import { NO_SESSION_TEXT, loginErrorText, nextView } from "./session.js";

const REFRESH_MS = 5 * 60 * 1000;

const content = document.getElementById("content");
const banner = document.getElementById("banner");
const bannerText = document.getElementById("banner-text");
const dataTime = document.getElementById("data-time");
const refreshButton = document.getElementById("refresh");
const header = document.getElementById("header");
const loginView = document.getElementById("login-view");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const loginButton = document.getElementById("login-submit");
const userBox = document.getElementById("user");
const userName = document.getElementById("user-name");
const logoutButton = document.getElementById("logout");

let loading = false;
let lastAttempt = 0;
let timer = null;
// Растёт при каждом показе формы входа: ответы на запросы прошлой сессии отбрасываются.
let session = 0;

function setRefreshing(value) {
  loading = value;
  refreshButton.disabled = value;
  refreshButton.textContent = value ? "Обновляю…" : "Обновить";
}

// Убирает данные со страницы, останавливает автообновление и показывает форму входа.
function showLogin(message = "") {
  session += 1;
  clearTimeout(timer);
  setRefreshing(false);
  clearDashboard();
  content.hidden = true;
  banner.hidden = true;
  header.hidden = true;
  userBox.hidden = true;
  userName.textContent = "";
  dataTime.textContent = "Загрузка…";
  loginForm.elements.password.value = "";
  loginError.textContent = message;
  loginError.hidden = !message;
  loginView.hidden = false;
}

function hideLogin() {
  loginView.hidden = true;
  loginError.hidden = true;
  header.hidden = false;
}

async function showUser() {
  userBox.hidden = false;
  if (userName.textContent) return;
  const current = session;
  try {
    const me = await loadMe();
    if (current === session) userName.textContent = me.login;
  } catch (error) {
    if (current !== session) return;
    if (error.status === 401) showLogin();
    else console.warn(error); // имя не обязательно, спросим при следующем обновлении
  }
}

function showError(message) {
  bannerText.textContent = message;
  banner.hidden = false;
}

async function refresh({ afterLogin = false } = {}) {
  if (loading || !loginView.hidden) return;
  const current = session;
  lastAttempt = Date.now(); // только для таймера, ко времени из API не относится
  clearTimeout(timer);
  setRefreshing(true);
  let result;
  try {
    result = { ok: true, data: await loadDashboard() };
    if (current !== session) return;
    renderDashboard(result.data);
  } catch (error) {
    result = error;
  }
  if (current !== session) return;
  setRefreshing(false);

  const view = SAMPLE && !result.ok ? "error" : nextView(result);
  if (view === "login") {
    showLogin(afterLogin ? NO_SESSION_TEXT : "");
    return;
  }
  if (view === "dashboard") {
    content.hidden = false;
    banner.hidden = true;
    if (!SAMPLE) showUser();
  } else {
    console.warn(result);
    // Если данные уже показаны, оставляем их и предупреждаем.
    const stale = content.hidden ? "" : " Показаны прежние данные.";
    showError(`Не удалось загрузить данные. ${result.message}${stale}`);
    if (content.hidden) dataTime.textContent = "Нет данных";
  }
  timer = setTimeout(refresh, REFRESH_MS);
}

// Пароль нигде не сохраняется: берётся из поля и сразу уходит в запрос.
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (loginButton.disabled) return;
  const { login: nameInput, password } = loginForm.elements;
  loginButton.disabled = true;
  loginError.hidden = true;
  try {
    const user = await login(nameInput.value.trim(), password.value);
    userName.textContent = user.login;
    hideLogin();
    refresh({ afterLogin: true });
  } catch (error) {
    console.warn(error);
    password.value = "";
    loginError.textContent = loginErrorText(error);
    loginError.hidden = false;
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  try {
    await logout();
    showLogin();
  } catch (error) {
    // Без ответа сервера cookie остаётся, поэтому не делаем вид, что вышли.
    if (error.status === 401) showLogin();
    else showError(`Не удалось выйти. ${error.message}`);
  } finally {
    logoutButton.disabled = false;
  }
});

refreshButton.addEventListener("click", () => refresh());
document.getElementById("retry").addEventListener("click", () => refresh());

// iPhone замораживает таймеры в фоне: при возвращении на страницу обновляем, если пора.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && Date.now() - lastAttempt >= REFRESH_MS) refresh();
});

// Версию пишет деплой в version.txt. На своём компьютере файла нет — тогда ничего не показываем.
async function showVersion() {
  try {
    const response = await fetch("version.txt", { cache: "no-store" });
    if (!response.ok) return;
    const version = (await response.text()).trim();
    if (!/^\d+(\.\d+)+$/.test(version)) return;
    const footer = document.getElementById("version");
    footer.textContent = `Версия ${version}`;
    footer.hidden = false;
  } catch {
    // Версия не обязательна.
  }
}

showVersion();
refresh();
