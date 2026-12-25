import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ORIGIN = "https://local.gless.group";

// Загружает sw.js с поддельным self и возвращает обработчики.
function load(windows = []) {
  const handlers = {};
  const shown = [];
  const opened = [];
  const self = {
    location: new URL(`${ORIGIN}/sw.js?v=1.1`),
    addEventListener: (type, handler) => { handlers[type] = handler; },
    registration: { showNotification: async (title, options) => { shown.push({ title, ...options }); } },
    clients: { matchAll: async () => windows, openWindow: async (url) => { opened.push(url); } },
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), { self, URL, console });
  const fire = async (type, event) => {
    let done;
    handlers[type]({ ...event, waitUntil: (promise) => { done = promise; } });
    await done;
  };
  return { fire, shown, opened };
}

const data = (text) => ({ json: () => JSON.parse(text), text: () => text });

test("sw push: уведомление из JSON, из текста и без данных", async () => {
  const { fire, shown } = load();
  await fire("push", { data: data('{"title":"Сбой","body":"Текст","url":"/#h-tasks","tag":"t1"}') });
  await fire("push", { data: data("не json") });
  await fire("push", { data: null });
  await fire("push", { data: data("null") });
  assert.deepEqual(shown.map((n) => [n.title, n.body, n.tag, n.data.url]), [
    ["Сбой", "Текст", "t1", "/#h-tasks"],
    ["GlessGroup", "не json", "glessgroup", "/"],
    ["GlessGroup", "Новое уведомление", "glessgroup", "/"],
    ["GlessGroup", "Новое уведомление", "glessgroup", "/"],
  ]);
  assert.equal(shown[0].icon, "/icons/icon-192.png");
  assert.equal(shown[0].renotify, true);
});

test("sw notificationclick: открытое окно переиспользуется, иначе новое", async () => {
  const log = [];
  const client = {
    url: `${ORIGIN}/`,
    focus: async () => client,
    navigate: async (url) => { log.push(url); },
  };
  const click = (url) => ({ notification: { close: () => log.push("close"), data: { url } } });

  const open = load([client]);
  await open.fire("notificationclick", click("/#h-tasks"));
  await open.fire("notificationclick", click("https://example.com/x"));
  assert.deepEqual(log, ["close", `${ORIGIN}/#h-tasks`, "close"]);
  assert.deepEqual(open.opened, ["https://example.com/x"]);

  const closed = load([]);
  await closed.fire("notificationclick", click(undefined));
  assert.deepEqual(closed.opened, [`${ORIGIN}/`]);
});
