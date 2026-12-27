import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES } from "../js/notify-categories.js";
import {
  devicesText, noneEnabled, normalizePreferences, settlePreference, withPreference,
} from "../js/notify-state.js";

const off = { task_error: false, balance_low: false, task_missed: false, morning_summary: false };

test("CATEGORIES: порядок и названия", () => {
  assert.deepEqual(CATEGORIES.map((c) => [c.key, c.label]), [
    ["task_error", "Сбой задачи"],
    ["balance_low", "Пора пополнить кабинет"],
    ["task_missed", "Задача не запустилась"],
    ["morning_summary", "Утренняя сводка"],
  ]);
  assert.equal(CATEGORIES[1].hint, "💰 денег на Авито, Дроме или Директе меньше чем на 3 дня, после проверки в 11:00");
});

test("normalizePreferences: четыре ключа, только true включает", () => {
  assert.deepEqual(normalizePreferences({ balance_low: true, task_missed: "да", other: true }), { ...off, balance_low: true });
  assert.deepEqual(normalizePreferences(undefined), off);
});

test("noneEnabled", () => {
  assert.equal(noneEnabled(off), true);
  assert.equal(noneEnabled({ ...off, morning_summary: true }), false);
});

test("withPreference: прежний объект не меняется", () => {
  assert.deepEqual(withPreference(off, "task_error", true), { ...off, task_error: true });
  assert.equal(off.task_error, false);
});

test("settlePreference: ошибка откатывает только свой ключ", () => {
  const optimistic = { ...off, task_error: true, balance_low: true };
  assert.deepEqual(settlePreference(optimistic, "task_error", false, null), { ...off, balance_low: true });
});

test("settlePreference: ответ сервера меняет только свой ключ", () => {
  const optimistic = { ...off, task_error: true, balance_low: true };
  // Ответ на первый запрос ещё не знает про второй.
  assert.deepEqual(settlePreference(optimistic, "task_error", false, { ...off, task_error: true }), optimistic);
  assert.deepEqual(settlePreference(optimistic, "task_error", false, off), { ...off, balance_low: true });
  assert.deepEqual(settlePreference(optimistic, "task_error", false, {}), optimistic);
});

test("devicesText", () => {
  assert.equal(devicesText(2), "Устройств: 2");
  assert.equal(devicesText(0), "нет подписанных устройств");
});
