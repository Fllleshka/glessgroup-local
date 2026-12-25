import test from "node:test";
import assert from "node:assert/strict";
import { installTarget, isStandalone, showInstallBanner } from "../js/install-target.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";
// iPadOS с «версией для компьютера» и Safari на Mac присылают одну и ту же строку.
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

test("iPhone и iPad ведут на инструкцию для iOS", () => {
  assert.equal(installTarget(IPHONE, 5), "ios");
  assert.equal(installTarget(MAC_SAFARI, 5), "ios");
});

test("Android ведёт на инструкцию для Android", () => {
  assert.equal(installTarget(ANDROID, 5), "android");
});

test("на компьютере предлагается выбор", () => {
  assert.equal(installTarget(WINDOWS, 0), null);
  assert.equal(installTarget(MAC_SAFARI, 0), null);
});

test("установленное приложение распознаётся по display-mode и navigator.standalone", () => {
  const win = (matches, standalone) => ({ matchMedia: () => ({ matches }), navigator: { standalone } });
  assert.equal(isStandalone(win(true, undefined)), true);
  assert.equal(isStandalone(win(false, true)), true);
  assert.equal(isStandalone(win(false, undefined)), false);
});

test("баннер: не закрывали — показываем, в установленном приложении — нет", () => {
  assert.equal(showInstallBanner({ standalone: false, dismissedAt: null, now: 1798200000000 }), true);
  assert.equal(showInstallBanner({ standalone: true, dismissedAt: null, now: 1798200000000 }), false);
});

test("баннер: после крестика скрыт 30 дней", () => {
  const dismissedAt = "1798200000000";
  assert.equal(showInstallBanner({ standalone: false, dismissedAt, now: 1798200000000 }), false);
  assert.equal(showInstallBanner({ standalone: false, dismissedAt, now: 1800791999999 }), false);
  assert.equal(showInstallBanner({ standalone: false, dismissedAt, now: 1800792000000 }), true);
});

test("баннер: мусор или время из будущего в localStorage не прячут его навсегда", () => {
  assert.equal(showInstallBanner({ standalone: false, dismissedAt: "abc", now: 1798200000000 }), true);
  assert.equal(showInstallBanner({ standalone: false, dismissedAt: "1900000000000", now: 1798200000000 }), true);
});
