import test from "node:test";
import assert from "node:assert/strict";
import { cropRgba, dragRect, maxAspectRect, zoomView, restoreRect, removeBackground, detectBackground } from "../src/lib/crop.ts";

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

test("ズーム表示範囲は枠に余白を足し、画像の外には出ない", () => {
  assert.deepEqual(zoomView({ x: 40, y: 40, w: 20, h: 40 }, 100, 100), { x: 34, y: 30, w: 32, h: 60 });
  assert.deepEqual(zoomView({ x: 0, y: 0, w: 100, h: 100 }, 100, 100), { x: 0, y: 0, w: 100, h: 100 });
  const v = zoomView({ x: 0, y: 0, w: 4, h: 4 }, 100, 100); // 小さい枠でも最小の余白
  assert.deepEqual(v, { x: 0, y: 0, w: 10, h: 10 });
});

test("ズーム中の枠は表示範囲の外へ出ない", () => {
  const view = { x: 10, y: 10, w: 40, h: 40 };
  assert.deepEqual(dragRect({ x: 20, y: 20, w: 10, h: 10 }, "move", 100, 100, 100, 100, view), { x: 40, y: 40, w: 10, h: 10 });
  assert.deepEqual(dragRect({ x: 20, y: 20, w: 10, h: 10 }, "nw", -100, -100, 100, 100, view), { x: 10, y: 10, w: 20, h: 20 });
});

test("前回の切り取りは同サイズならそのまま、違うサイズなら比率で当てはめる", () => {
  const saved = { rect: { x: 10, y: 20, w: 30, h: 40 }, width: 100, height: 100 };
  assert.deepEqual(restoreRect(saved, 100, 100), saved.rect);
  assert.deepEqual(restoreRect(saved, 200, 50), { x: 20, y: 10, w: 60, h: 20 });
  const r = restoreRect({ rect: { x: 90, y: 90, w: 10, h: 10 }, width: 100, height: 100 }, 10, 10); // 縮小しても画像内
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 10 && r.y + r.h <= 10 && r.w >= 1);
});

function solid(w: number, h: number, fill: [number, number, number], dots: [number, number, [number, number, number]][] = []) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([...fill, 255], i * 4);
  for (const [x, y, c] of dots) data.set([...c, 255], (y * w + x) * 4);
  return { width: w, height: h, data };
}
const alphaAt = (img: { width: number; data: Uint8ClampedArray }, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3];

test("背景透過：外周とつながった背景色だけを透明にし、内側の同じ色は残す", () => {
  // 5×5、白背景。中央に赤の輪(3×3)があり、輪の中心は白。
  const red: [number, number, number] = [255, 0, 0];
  const dots: [number, number, [number, number, number]][] = [];
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) if (!(x === 2 && y === 2)) dots.push([x, y, red]);
  const img = solid(5, 5, [255, 255, 255], dots);
  assert.deepEqual(detectBackground(img), [255, 255, 255]);
  const out = removeBackground(img, { color: [255, 255, 255], tolerance: 0, contiguous: true });
  assert.equal(alphaAt(out, 0, 0), 0);
  assert.equal(alphaAt(out, 4, 4), 0);
  assert.equal(alphaAt(out, 1, 1), 255);
  assert.equal(alphaAt(out, 2, 2), 255); // 輪の内側の白は残る
  assert.equal(alphaAt(img, 0, 0), 255); // 元画像は変わらない
  const all = removeBackground(img, { color: [255, 255, 255], tolerance: 0, contiguous: false });
  assert.equal(alphaAt(all, 2, 2), 0); // つながり不問なら内側も消える
});

test("背景透過：許容値が大きいほど近い色も消える", () => {
  const img = solid(3, 1, [250, 250, 250], [[1, 0, [230, 230, 230]]]);
  assert.equal(alphaAt(removeBackground(img, { color: [255, 255, 255], tolerance: 5, contiguous: false }), 1, 0), 255);
  assert.equal(alphaAt(removeBackground(img, { color: [255, 255, 255], tolerance: 15, contiguous: false }), 1, 0), 0);
  assert.equal(detectBackground({ width: 1, height: 1, data: new Uint8ClampedArray([1, 2, 3, 0]) }), null);
});

test("縦横比を固定したまま角をドラッグでき、画像の外には出ない", () => {
  const start = { x: 10, y: 10, w: 160, h: 90 };
  const r = dragRect(start, "se", 32, 0, 400, 300, undefined, 16 / 9);
  assert.deepEqual({ x: r.x, y: r.y }, { x: 10, y: 10 });
  assert.ok(Math.abs(r.w / r.h - 16 / 9) < 0.03 && r.w === 192);
  const edge = dragRect(start, "se", 9999, 9999, 400, 300, undefined, 16 / 9); // 範囲いっぱいまで
  assert.ok(edge.x + edge.w <= 400 && edge.y + edge.h <= 300 && Math.abs(edge.w / edge.h - 16 / 9) < 0.03);
  const side = dragRect({ ...start, x: 100 }, "s", 0, 18, 400, 300, undefined, 16 / 9); // 下辺だけでも比率は保つ
  assert.ok(Math.abs(side.w / side.h - 16 / 9) < 0.05 && side.h === 108);
});

test("縦横比つきの最大の枠は画像の中央に置かれる", () => {
  assert.deepEqual(maxAspectRect(1600, 1600, 16 / 9), { x: 0, y: 350, w: 1600, h: 900 });
  assert.deepEqual(maxAspectRect(800, 200, 16 / 9), { x: 222, y: 0, w: 356, h: 200 });
});
