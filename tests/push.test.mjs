import test from "node:test";
import assert from "node:assert/strict";
import {
  deniedHint, pushErrorText, pushState, pushText, sameKey, testResultText, urlBase64ToUint8Array,
} from "../js/push.js";

test("urlBase64ToUint8Array: base64url без выравнивания", () => {
  assert.deepEqual(urlBase64ToUint8Array("AQID"), new Uint8Array([1, 2, 3]));
  assert.deepEqual(urlBase64ToUint8Array("-_8"), new Uint8Array([251, 255]));
  assert.deepEqual(urlBase64ToUint8Array("BA"), new Uint8Array([4]));
});

test("sameKey: сравнение ключа подписки с ключом сервера", () => {
  const key = new Uint8Array([1, 2, 3]);
  assert.equal(sameKey(new Uint8Array([1, 2, 3]).buffer, key), true);
  assert.equal(sameKey(new Uint8Array([1, 2, 4]).buffer, key), false);
  assert.equal(sameKey(new Uint8Array([1, 2]).buffer, key), false);
  assert.equal(sameKey(null, key), true);
});

const base = {
  supported: true, standalone: false, isIOS: false,
  permission: "default", hasSubscription: false, configured: true,
};

test("pushState: все состояния", () => {
  const cases = [
    [{ supported: false, isIOS: true }, "ios-install"],
    [{ supported: false, isIOS: true, standalone: true }, "unsupported"],
    [{ supported: false }, "unsupported"],
    [{ configured: false, permission: "denied" }, "not-configured"],
    [{ permission: "denied", hasSubscription: true }, "denied"],
    [{}, "off"],
    [{ permission: "granted" }, "off"],
    [{ hasSubscription: true }, "off"],
    [{ permission: "granted", hasSubscription: true }, "subscribed"],
  ];
  for (const [change, expected] of cases) {
    assert.equal(pushState({ ...base, ...change }), expected, JSON.stringify(change));
  }
});

test("pushText: текст каждого состояния", () => {
  assert.equal(pushText("ios-install"), "Уведомления работают в приложении на экране «Домой»");
  assert.equal(pushText("unsupported"), "Этот браузер не поддерживает уведомления");
  assert.equal(pushText("not-configured"), "Уведомления пока не настроены на сервере");
  assert.equal(pushText("off"), "Уведомления на этом устройстве выключены");
  assert.equal(pushText("subscribed"), "Уведомления включены на этом устройстве");
  assert.equal(pushText("denied"), "Уведомления запрещены в настройках телефона/браузера");
  assert.equal(deniedHint(true), "Разрешить: Настройки → Уведомления → GlessGroup");
  assert.equal(deniedHint(false), "Разрешить: значок замка в адресной строке → Уведомления");
});

test("testResultText и pushErrorText", () => {
  assert.equal(testResultText({ sent: 2, failed: 0, errors: [] }), "Отправлено: 2");
  assert.equal(testResultText({ sent: 1, failed: 1, errors: ["410"] }), "Отправлено: 1, не доставлено: 1: 410");
  assert.equal(testResultText({ sent: 0, failed: 1, errors: ["таймаут"] }), "Не отправлено: таймаут");
  assert.equal(pushErrorText({ detail: "Нет подписок" }), "Нет подписок");
  assert.equal(pushErrorText(new Error("Нет связи с сервером.")), "Нет связи с сервером.");
  assert.equal(pushErrorText(new DOMException("push service error", "AbortError")), "Попробуйте ещё раз.");
});
