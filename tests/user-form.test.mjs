import test from "node:test";
import assert from "node:assert/strict";
import { deleteConfirmText, newUserError } from "../js/user-form.js";

const form = (change) => ({ login: "new", password: "пароль", repeat: "пароль", ...change });

test("newUserError: верная форма", () => {
  assert.equal(newUserError(form()), "");
  assert.equal(newUserError(form({ login: ` ${"a".repeat(64)} ` })), "");
  assert.equal(newUserError(form({ password: "1", repeat: "1" })), "");
});

test("newUserError: логин", () => {
  assert.equal(newUserError(form({ login: "   " })), "Введите логин");
  assert.equal(newUserError(form({ login: "a".repeat(65) })), "Логин должен быть не длиннее 64 символов");
});

test("newUserError: пароль", () => {
  assert.equal(newUserError(form({ password: "", repeat: "" })), "Введите пароль");
  const long = "p".repeat(257);
  assert.equal(newUserError(form({ password: long, repeat: long })), "Пароль должен быть не длиннее 256 символов");
  assert.equal(newUserError(form({ repeat: "пароль " })), "Пароли не совпадают");
});

test("deleteConfirmText", () => {
  assert.equal(deleteConfirmText("director"), "Удалить учётку director? Его устройства перестанут получать уведомления.");
});
