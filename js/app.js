// Точка входа: загрузка, отрисовка, автообновление.
import { loadDashboard } from "./api.js";
import { renderDashboard } from "./render.js";

const REFRESH_MS = 5 * 60 * 1000;

const content = document.getElementById("content");
const banner = document.getElementById("banner");
const bannerText = document.getElementById("banner-text");
const dataTime = document.getElementById("data-time");
const refreshButton = document.getElementById("refresh");

let loading = false;
let lastAttempt = 0;
let timer = null;

async function refresh() {
  if (loading) return;
  loading = true;
  lastAttempt = Date.now(); // только для таймера, ко времени из API не относится
  clearTimeout(timer);
  refreshButton.disabled = true;
  refreshButton.textContent = "Обновляю…";
  try {
    renderDashboard(await loadDashboard());
    content.hidden = false;
    banner.hidden = true;
  } catch (error) {
    console.warn(error);
    // Если данные уже показаны, оставляем их и предупреждаем.
    const stale = content.hidden ? "" : " Показаны прежние данные.";
    bannerText.textContent = `Не удалось загрузить данные. ${error.message}${stale}`;
    banner.hidden = false;
    if (content.hidden) dataTime.textContent = "Нет данных";
  } finally {
    loading = false;
    refreshButton.disabled = false;
    refreshButton.textContent = "Обновить";
    timer = setTimeout(refresh, REFRESH_MS);
  }
}

refreshButton.addEventListener("click", refresh);
document.getElementById("retry").addEventListener("click", refresh);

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
