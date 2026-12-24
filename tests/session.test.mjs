// Тесты чистой логики входа из js/session.js.
import test from "node:test";
import assert from "node:assert/strict";
import * as s from "../js/session.js";

test("isSampleMode", () => {
  assert.equal(s.isSampleMode("", false), false);
  assert.equal(s.isSampleMode("?sample=1", false), true);
  assert.equal(s.isSampleMode("?sample=errors", false), true);
  assert.equal(s.isSampleMode("?sample=0", false), false);
  assert.equal(s.isSampleMode("", true), true);
});

test("nextView", () => {
  assert.equal(s.nextView({ ok: true }), "dashboard");
  assert.equal(s.nextView({ status: 401 }), "login");
  assert.equal(s.nextView({ status: 403 }), "error");
  assert.equal(s.nextView({ status: 500 }), "error");
  assert.equal(s.nextView({}), "error");
});

test("loginErrorText", () => {
  assert.equal(s.loginErrorText({ status: 401, detail: "Неверный логин или пароль" }), "Неверный логин или пароль");
  assert.equal(s.loginErrorText({ status: 401 }), "Неверный логин или пароль");
  assert.equal(s.loginErrorText({}), "Нет связи с сервером, попробуйте ещё раз");
  assert.equal(s.loginErrorText({ status: 500 }), "Сервер ответил ошибкой 500.");
  assert.equal(s.loginErrorText({ status: 422, detail: [{ msg: "x" }] }), "Сервер ответил ошибкой 422.");
});
