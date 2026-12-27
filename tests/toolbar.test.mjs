// Тесты затенения краёв строки кнопок из js/toolbar.js.
import test from "node:test";
import assert from "node:assert/strict";
import { edgeFades } from "../js/toolbar.js";

const fades = (scrollLeft, scrollWidth, clientWidth) => edgeFades({ scrollLeft, scrollWidth, clientWidth });

test("edgeFades: всё помещается — без затенения", () => {
  assert.deepEqual(fades(0, 328, 328), { left: false, right: false });
  assert.deepEqual(fades(0, 0, 0), { left: false, right: false }); // шапка скрыта
});

test("edgeFades: начало, середина и конец прокрутки", () => {
  assert.deepEqual(fades(0, 420, 328), { left: false, right: true });
  assert.deepEqual(fades(40, 420, 328), { left: true, right: true });
  assert.deepEqual(fades(92, 420, 328), { left: true, right: false });
});

test("edgeFades: дробная прокрутка в пределах пикселя не считается", () => {
  assert.deepEqual(fades(0.5, 329, 328), { left: false, right: false });
  assert.deepEqual(fades(91.4, 420, 328), { left: true, right: false });
});
