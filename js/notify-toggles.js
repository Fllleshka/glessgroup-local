// Четыре переключателя видов уведомлений: изменение видно сразу, при ошибке откатывается.
import { CATEGORIES } from "./notify-categories.js";
import { pushErrorText } from "./push.js";
import { settlePreference, withPreference } from "./notify-state.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * idPrefix — уникален на странице. save(key, value) возвращает сохранённые настройки.
 * onChange получает настройки после каждого изменения; onError возвращает true,
 * если ошибка уже обработана страницей (например, кончилась сессия).
 */
export function createToggles({ idPrefix, preferences, save, onChange = () => {}, onError = () => false }) {
  let current = preferences;
  const list = element("ul", "switches");
  for (const { key, label, hint } of CATEGORIES) {
    const id = `${idPrefix}-${key}`;
    const item = element("li", "switch-item");
    const row = element("label", "switch-row");
    const text = element("span", "switch-text");
    const name = element("span", "switch-label", label);
    name.id = `${id}-label`;
    const about = element("span", "switch-hint", hint);
    about.id = `${id}-hint`;
    text.append(name, about);

    const input = element("input", "switch");
    input.type = "checkbox";
    input.id = id;
    input.name = key;
    input.setAttribute("role", "switch");
    input.setAttribute("aria-labelledby", name.id);
    input.setAttribute("aria-describedby", about.id);
    input.checked = current[key];

    const error = element("p", "switch-error");
    error.setAttribute("role", "alert");
    error.hidden = true;

    input.addEventListener("change", async () => {
      const previous = current[key];
      const hadFocus = document.activeElement === input;
      current = withPreference(current, key, input.checked);
      input.disabled = true;
      error.hidden = true;
      onChange(current);
      let response = null;
      let failure = null;
      try {
        response = await save(key, input.checked);
      } catch (reason) {
        console.warn(reason);
        failure = reason;
      }
      // Пока ждали ответ, список могли убрать со страницы: выход, конец сессии.
      if (!list.isConnected) return;
      current = settlePreference(current, key, previous, response);
      input.checked = current[key];
      input.disabled = false;
      // Выключенный на время сохранения элемент теряет фокус — возвращаем.
      if (hadFocus && document.activeElement === document.body) input.focus();
      onChange(current);
      if (failure && !onError(failure)) {
        error.textContent = `Не сохранено. ${pushErrorText(failure)}`;
        error.hidden = false;
      }
    });

    row.append(text, input);
    item.append(row, error);
    list.append(item);
  }
  return list;
}
