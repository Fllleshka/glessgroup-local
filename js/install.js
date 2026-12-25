// Страницы install/ios.html и install/android.html: без входа, без API и без данных.
import { isStandalone } from "./install-target.js";

const ADDRESS = "https://local.gless.group";

const installed = document.getElementById("installed");
const promptBox = document.getElementById("prompt-box");
const promptButton = document.getElementById("prompt-install");
const promptStatus = document.getElementById("prompt-status");
const copyButton = document.getElementById("copy");
const copyStatus = document.getElementById("copy-status");

const standalone = isStandalone(window);
installed.hidden = !standalone;

copyButton?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(ADDRESS);
    copyStatus.textContent = "Адрес скопирован. Вставьте его в адресную строку Safari.";
  } catch (error) {
    console.warn(error);
    copyStatus.textContent = "Скопировать не получилось. Наберите в Safari: local.gless.group";
  }
});

// Chrome на Android сам сообщает, что сайт можно установить. Если события нет, кнопки нет.
if (promptBox && !standalone) {
  let deferred = null;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    promptButton.hidden = false;
    promptBox.hidden = false;
  });

  promptButton.addEventListener("click", async () => {
    const event = deferred;
    if (!event) return;
    deferred = null; // окно установки можно открыть только один раз
    promptButton.hidden = true;
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      promptStatus.textContent = outcome === "accepted"
        ? "Приложение устанавливается. Значок GlessGroup появится на экране телефона."
        : "Установка отменена. Можно поставить приложение по шагам ниже.";
    } catch (error) {
      console.warn(error);
      promptStatus.textContent = "Не получилось. Поставьте приложение по шагам ниже.";
    }
  });

  window.addEventListener("appinstalled", () => {
    promptButton.hidden = true;
    promptBox.hidden = false;
    promptStatus.textContent = "Приложение установлено ✅ Откройте значок GlessGroup на экране телефона.";
  });
}
