import test from "node:test";
import assert from "node:assert/strict";
import { cropRgba, dragRect } from "../src/lib/crop.ts";

const full = { x: 0, y: 0, w: 100, h: 50 };
test("角をドラッグすると縦横比が自由に変わり、1px未満や画像外にならない", () => {
  assert.deepEqual(dragRect(full, "se", -60, -10, 100, 50), { x: 0, y: 0, w: 40, h: 40 });
  assert.deepEqual(dragRect(full, "nw", 30, 20, 100, 50), { x: 30, y: 20, w: 70, h: 30 });
  assert.deepEqual(dragRect(full, "e", -500, 0, 100, 50), { x: 0, y: 0, w: 1, h: 50 });
  assert.deepEqual(dragRect(full, "se", 50, 50, 100, 50), full);
});
test("移動は画像の内側に収まる", () => {
  const r = { x: 10, y: 10, w: 20, h: 20 };
  assert.deepEqual(dragRect(r, "move", 500, -500, 100, 50), { x: 80, y: 0, w: 20, h: 20 });
});
test("切り取りで指定範囲のピクセルだけが残る", () => {
  const data = new Uint8ClampedArray(4 * 3 * 4);
  for (let i = 0; i < 12; i++) data[i * 4] = i;
  const c = cropRgba({ width: 4, height: 3, data }, { x: 1, y: 1, w: 2, h: 2 });
  assert.equal(c.width, 2); assert.equal(c.height, 2);
  assert.deepEqual([...c.data].filter((_, i) => i % 4 === 0), [5, 6, 9, 10]);
});
