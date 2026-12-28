// Тесты жеста «потяните, чтобы обновить» из js/pull-refresh.js.
import test from "node:test";
import assert from "node:assert/strict";
import {
  PULL_MAX, PULL_THRESHOLD, createPullGesture, isPullGesture, pullOffset, pullState,
} from "../js/pull-refresh.js";

test("pullOffset: половина пути пальца, не меньше нуля и не больше предела", () => {
  assert.equal(pullOffset(-50), 0);
  assert.equal(pullOffset(0), 0);
  assert.equal(pullOffset(100), 50);
  assert.equal(pullOffset(1000), PULL_MAX);
});

test("pullState: пусто, недотяг, за порогом", () => {
  assert.equal(pullState(0), "idle");
  assert.equal(pullState(1), "pull");
  assert.equal(pullState(PULL_THRESHOLD - 0.5), "pull");
  assert.equal(pullState(PULL_THRESHOLD), "release");
});

test("isPullGesture: только вниз и больше по вертикали, чем по горизонтали", () => {
  assert.equal(isPullGesture(3, 5), null);
  assert.equal(isPullGesture(2, 20), true);
  assert.equal(isPullGesture(-15, 20), true);
  assert.equal(isPullGesture(20, 15), false);
  assert.equal(isPullGesture(-30, 4), false);
  assert.equal(isPullGesture(20, 20), false);
  assert.equal(isPullGesture(0, -20), false);
});

// Ведёт палец из (100, 100) по точкам и отпускает.
function swipe(points, atTop = true) {
  const gesture = createPullGesture();
  gesture.start(100, 100, atTop);
  const offsets = points.map(([x, y, top = true]) => gesture.move(x, y, top));
  return { offsets, release: gesture.end() };
}

test("жест: за порогом обновляет, недотяг — нет", () => {
  assert.deepEqual(swipe([[100, 160], [100, 260]]), { offsets: [30, 80], release: true });
  assert.deepEqual(swipe([[100, 200]]), { offsets: [50], release: false });
});

test("жест: вернули палец назад — обновления нет", () => {
  assert.deepEqual(swipe([[100, 300], [100, 120]]), { offsets: [100, 10], release: false });
});

test("жест: горизонтальный не становится нашим, даже если потом повести вниз", () => {
  assert.deepEqual(swipe([[140, 105], [140, 400]]), { offsets: [0, 0], release: false });
});

test("жест: не с самого верха или пошла прокрутка — не наш", () => {
  assert.deepEqual(swipe([[100, 400]], false), { offsets: [0], release: false });
  assert.deepEqual(swipe([[100, 300], [100, 320, false], [100, 400]]), { offsets: [100, 0, 0], release: false });
});

test("жест: после отмены и после отпускания ничего не остаётся", () => {
  const gesture = createPullGesture();
  gesture.start(0, 0, true);
  gesture.move(0, 300, true);
  gesture.cancel();
  assert.equal(gesture.move(0, 300, true), 0);
  assert.equal(gesture.end(), false);
  gesture.start(0, 0, true);
  gesture.move(0, 300, true);
  assert.equal(gesture.end(), true);
  assert.equal(gesture.end(), false);
});
