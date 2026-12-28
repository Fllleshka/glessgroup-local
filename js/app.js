// Точка входа: вход, загрузка, отрисовка, автообновление.
import { SAMPLE, loadDashboard, loadMe, login, logout } from "./api.js";
import { clearDashboard, renderDashboard } from "./render.js";
import {
  deleteSnapshot, offlineText, readSnapshot, saveSnapshot, swVersion, viewAfterLoad,
} from "./offline.js";
import { NO_SESSION_TEXT, loginErrorText } from "./session.js";
import { createPushPanel } from "./push-panel.js";
import { watchToolbar } from "./toolbar.js";
import { watchPullRefresh } from "./pull-refresh.js";
import { DISMISS_KEY, installTarget, isStandalone, showInstallBanner } from "./install-target.js";

const REFRESH_MS = 5 * 60 * 1000;
// При возвращении в приложение данные нужны свежее, чем по таймеру.
const RETURN_REFRESH_MS = 60 * 1000;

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
// Имя, «Уведомления» и «Выйти» — только после входа.
const userItems = document.querySelectorAll("[data-user]");
const userName = document.getElementById("user-name");
const logoutButton = document.getElementById("logout");
const toolbar = document.getElementById("toolbar");
// Ссылка на админку: только если /auth/me сказал is_admin.
const adminLink = document.getElementById("admin-link");

const push = createPushPanel({
  button: document.getElementById("push-toggle"),
  panel: document.getElementById("push-panel"),
  onUnauthorized: () => showLogin(),
});

let loading = false;
let lastAttempt = 0;
let timer = null;
// Ответ /auth/me уже получен в этой сессии.
let meLoaded = false;
// Растёт при каждом показе формы входа: ответы на запросы прошлой сессии отбрасываются.
let session = 0;
// generated_at данных, которые сейчас на странице.
let shownAt = "";

// Само обращение к localStorage тоже может бросить исключение.
function storage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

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
  push.reset();
  clearDashboard();
  // Выход или конец сессии: на устройстве не должно остаться данных.
  deleteSnapshot(storage());
  shownAt = "";
  content.hidden = true;
  banner.hidden = true;
  header.hidden = true;
  for (const item of userItems) item.hidden = true;
  userName.textContent = "";
  adminLink.hidden = true;
  meLoaded = false;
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
  // Появились новые кнопки слева: scroll-snap держится за прежнюю «Обновить», возвращаем в начало.
  if (logoutButton.hidden) {
    for (const item of userItems) item.hidden = false;
    toolbar.scrollLeft = 0;
  }
  // Ответ входа не содержит is_admin, поэтому спрашиваем, даже если имя уже известно.
  if (meLoaded) return;
  const current = session;
  try {
    const me = await loadMe();
    if (current !== session) return;
    meLoaded = true;
    userName.textContent = me.login;
    adminLink.hidden = me.is_admin !== true;
    toolbar.scrollLeft = 0;
  } catch (error) {
    if (current !== session) return;
    if (error.status === 401) showLogin();
    else console.warn(error); // имя не обязательно, спросим при следующем обновлении
  }
}

// Нет связи: оставляем то, что на экране, а после нового запуска показываем снимок.
function showOffline(snapshot) {
  if (!shownAt) {
    try {
      renderDashboard(snapshot.data);
    } catch (error) {
      console.warn(error); // снимок от другой версии панели
      deleteSnapshot(storage());
      clearDashboard();
      return false;
    }
    shownAt = snapshot.generated_at;
    content.hidden = false;
  }
  showError(offlineText(shownAt));
  return true;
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
    shownAt = result.data.generated_at;
    saveSnapshot(storage(), result.data, SAMPLE);
  } catch (error) {
    result = error;
  }
  if (current !== session) return;
  setRefreshing(false);

  const snapshot = SAMPLE || result.ok ? null : readSnapshot(storage());
  let view = viewAfterLoad(result, snapshot, SAMPLE);
  if (view === "login") {
    showLogin(afterLogin ? NO_SESSION_TEXT : "");
    return;
  }
  if (view === "snapshot" && !showOffline(snapshot)) view = "error";
  if (view === "dashboard") {
    content.hidden = false;
    banner.hidden = true;
    if (!SAMPLE) showUser();
  } else if (view === "error") {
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
    await push.beforeLogout(); // пока сессия жива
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

window.addEventListener("online", () => refresh());

// iPhone замораживает таймеры в фоне: при возвращении на страницу обновляем, если пора.
function refreshOnReturn() {
  if (Date.now() - lastAttempt >= RETURN_REFRESH_MS) refresh();
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshOnReturn();
});
// Возврат «назад» из bfcache: страница не загружается заново.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshOnReturn();
});

// Тот же refresh(), что и у кнопки. На форме входа и пока запрос уже идёт жест не начинается.
watchPullRefresh({
  indicator: document.getElementById("pull-refresh"),
  isEnabled: () => loginView.hidden && !loading,
  onRefresh: () => refresh(),
});

// Версию пишет деплой в version.txt: она идёт в подвал и в имя кэша service worker.
// На своём компьютере файла нет — тогда подвала нет, а версия кэша "dev".
async function loadVersion() {
  try {
    const response = await fetch("version.txt", { cache: "no-store" });
    return swVersion(response.status, await response.text());
  } catch {
    return null; // нет связи: прежний service worker остаётся
  }
}

async function start() {
  const version = await loadVersion();
  if (!version) return;
  if (version !== "dev") {
    const footer = document.getElementById("version");
    footer.textContent = `Версия ${version}`;
    footer.hidden = false;
  }
  try {
    await navigator.serviceWorker?.register(`/sw.js?v=${version}`);
  } catch (error) {
    console.warn(error); // без service worker панель работает как обычный сайт
  }
}

// Баннер вверху и ссылка в подвале: в установленном приложении они не нужны.
function setupInstall() {
  const standalone = isStandalone(window);
  if (standalone) return;
  const target = installTarget(navigator.userAgent, navigator.maxTouchPoints);
  for (const box of document.querySelectorAll("[data-install]")) {
    const auto = box.querySelector('[data-target="auto"]');
    const choose = box.querySelector('[data-target="choose"]');
    auto.hidden = !target;
    choose.hidden = Boolean(target);
    if (target) auto.href = `install/${target}.html`;
    box.hidden = false;
  }

  const installBanner = document.getElementById("install-banner");
  let dismissedAt = null;
  try {
    dismissedAt = window.localStorage.getItem(DISMISS_KEY);
  } catch (error) {
    console.warn(error);
  }
  installBanner.hidden = !showInstallBanner({ standalone, dismissedAt, now: Date.now() });
  document.getElementById("install-dismiss").addEventListener("click", () => {
    installBanner.hidden = true;
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (error) {
      console.warn(error); // не запомнится — покажем в следующий раз
    }
  });
}

setupInstall();
watchToolbar(toolbar);
start();
refresh();
