import test from "node:test";
import assert from "node:assert/strict";
import { splitSheet, normalizePart } from "../src/lib/sprite.ts";

function sheet(scale: number, blur = false) {
  const w = 256 * scale, h = 384 * scale, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cell = Math.floor(y / (96 * scale)) * 4 + Math.floor(x / (64 * scale)); const i = (y * w + x) * 4;
    if (cell === 5) continue; // 空マス
    d[i] = cell * 10; d[i + 1] = 100; d[i + 2] = 50; d[i + 3] = 255;
  }
  if (blur) d[(10 * w + 10) * 4] = 7;
  return { w, h, d };
}
test("256×384を16マスに正確に分割、空マスを検出", () => {
  const { w, h, d } = sheet(1); const r = splitSheet(w, h, d);
  assert.ok(r.ok); assert.equal(r.cells.length, 16); assert.equal(r.warnings.length, 0);
  assert.equal(r.cells[3].data[0], 30); assert.equal(r.cells[12].data[0], 120); assert.equal(r.cells[0].data.length, 64 * 96 * 4);
  assert.equal(r.cells[5].empty, true); assert.equal(r.cells[4].empty, false);
});
test("整数倍(2倍)は最近傍で戻し、同じ結果になる", () => {
  const a = splitSheet(256, 384, sheet(1).d), b = splitSheet(512, 768, sheet(2).d);
  assert.ok(b.ok); assert.equal(b.scale, 2); assert.deepEqual(b.cells[7].data, a.cells[7].data);
});
test("補間(にじみ)を警告する", () => {
  const { w, h, d } = sheet(2, true); const r = splitSheet(w, h, d);
  assert.ok(r.ok); assert.ok(r.warnings.some((x) => x.includes("補間")));
});
test("規格外サイズ・縦横比違いは拒否（変形しない）", () => {
  assert.equal(splitSheet(300, 384, new Uint8ClampedArray(300 * 384 * 4)).ok, false);
  assert.equal(splitSheet(512, 384, new Uint8ClampedArray(512 * 384 * 4)).ok, false);
});
test("単体パーツは任意サイズを64×96へアスペクト比保持で正規化する", () => {
  assert.ok(normalizePart(64, 96, new Uint8ClampedArray(64 * 96 * 4)).ok);
  assert.ok(normalizePart(1024, 1536, new Uint8ClampedArray(1024 * 1536 * 4)).ok);
  assert.ok(normalizePart(4096, 4096, new Uint8ClampedArray(4096 * 4096 * 4)).ok);
  assert.equal(normalizePart(4097, 4096, new Uint8ClampedArray(4097 * 4096 * 4)).ok, false);
  assert.equal(normalizePart(64, 64, new Uint8ClampedArray(64 * 64 * 4)).ok, true);
});
