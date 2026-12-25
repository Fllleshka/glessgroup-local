// Тесты офлайн-снимка из js/offline.js и списка файлов service worker.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import * as o from "../js/offline.js";

function memory() {
  const items = new Map();
  return {
    items,
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
  };
}

const broken = {
  getItem() { throw new Error("SecurityError"); },
  setItem() { throw new Error("QuotaExceededError"); },
  removeItem() { throw new Error("SecurityError"); },
};

const data = { generated_at: "2026-12-24T15:30:00", tasks: [] };

test("снимок: сохранить, прочитать, удалить", () => {
  const storage = memory();
  o.saveSnapshot(storage, data, false);
  assert.deepEqual([...storage.items.keys()], ["glessgroup.snapshot"]);
  assert.equal(storage.items.get("glessgroup.snapshot"),
    '{"generated_at":"2026-12-24T15:30:00","data":{"generated_at":"2026-12-24T15:30:00","tasks":[]}}');
  assert.deepEqual(o.readSnapshot(storage), { generated_at: "2026-12-24T15:30:00", data });
  o.deleteSnapshot(storage);
  assert.equal(o.readSnapshot(storage), null);
});

test("в режиме примера снимок не пишется", () => {
  const storage = memory();
  o.saveSnapshot(storage, data, true);
  assert.equal(storage.items.size, 0);
});

test("повреждённый или недоступный снимок не ломает страницу", () => {
  const storage = memory();
  for (const value of ["{", "null", "{}", '{"generated_at":"x","data":null}']) {
    storage.setItem("glessgroup.snapshot", value);
    assert.equal(o.readSnapshot(storage), null);
  }
  assert.equal(o.readSnapshot(broken), null);
  assert.equal(o.readSnapshot(null), null);
  o.saveSnapshot(broken, data, false);
  o.saveSnapshot(null, data, false);
  o.deleteSnapshot(broken);
  o.deleteSnapshot(null);
});

test("viewAfterLoad", () => {
  const snapshot = { generated_at: data.generated_at, data };
  assert.equal(o.viewAfterLoad({ ok: true }, snapshot, false), "dashboard");
  assert.equal(o.viewAfterLoad({ network: true }, snapshot, false), "snapshot");
  assert.equal(o.viewAfterLoad({ network: true }, null, false), "error");
  assert.equal(o.viewAfterLoad({ status: 401 }, snapshot, false), "login");
  assert.equal(o.viewAfterLoad({ status: 500 }, snapshot, false), "error");
  assert.equal(o.viewAfterLoad({}, snapshot, false), "error");
  assert.equal(o.viewAfterLoad({ network: true }, snapshot, true), "error");
  assert.equal(o.viewAfterLoad({ status: 401 }, snapshot, true), "error");
});

test("offlineText", () => {
  assert.equal(o.offlineText("2026-12-24T15:30:00"), "Нет связи — показаны данные на 24.12 15:30 (Омск)");
});

test("swVersion", () => {
  assert.equal(o.swVersion(200, "1.42\n"), "1.42");
  assert.equal(o.swVersion(404, "Not Found"), "dev");
  assert.equal(o.swVersion(200, "<!doctype html>"), null);
  assert.equal(o.swVersion(500, "1.42"), null);
});

test("sw.js кэширует все модули, и все файлы из списка существуют", () => {
  const root = new URL("../", import.meta.url);
  const source = readFileSync(new URL("sw.js", root), "utf8");
  const shell = [...source.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const name of readdirSync(new URL("js/", root))) assert.ok(shell.includes(`js/${name}`), name);
  for (const path of shell) assert.ok(existsSync(new URL(path, root)), path);
});
