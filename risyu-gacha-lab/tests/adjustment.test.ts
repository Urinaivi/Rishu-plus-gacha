import test from "node:test";
import assert from "node:assert/strict";
import { defaultAnchor, defaultPartAdjustment, transformPartPixels } from "../src/lib/avatar/adjustment.ts";
import { normalizePart } from "../src/lib/sprite.ts";
import { layerAdjustments } from "../src/lib/avatar/equipment.ts";

function pixels(points: [number, number][]) {
  const data = new Uint8ClampedArray(64 * 96 * 4);
  for (const [x, y] of points) {
    const i = (y * 64 + x) * 4;
    data[i] = 220; data[i + 1] = 30; data[i + 2] = 80; data[i + 3] = 255;
  }
  return data;
}

test("larger PNG is aspect-ratio normalized to a 64x96 part", () => {
  const rgba = new Uint8ClampedArray(1024 * 1536 * 4);
  rgba.fill(255);
  const result = normalizePart(1024, 1536, rgba);
  assert.equal(result.ok, true);
  assert.equal(result.cell?.data.length, 64 * 96 * 4);

  const large = normalizePart(4096, 4096, new Uint8ClampedArray(4096 * 4096 * 4));
  assert.equal(large.ok, true);
  assert.equal(large.cell?.data.length, 64 * 96 * 4);

  const tooLarge = normalizePart(4097, 4096, new Uint8ClampedArray(4097 * 4096 * 4));
  assert.equal(tooLarge.ok, false);
});

test("category defaults place anchors on the relevant body landmarks", () => {
  assert.deepEqual(defaultAnchor("back_hair"), { anchorX: 32, anchorY: 8 });
  assert.deepEqual(defaultAnchor("top"), { anchorX: 32, anchorY: 30 });
  assert.deepEqual(defaultAnchor("bottom"), { anchorX: 32, anchorY: 52 });
  assert.deepEqual(defaultAnchor("shoes"), { anchorX: 32, anchorY: 90 });
  assert.deepEqual(defaultAnchor("acc", "ハートのネックレス"), { anchorX: 32, anchorY: 30 });
  assert.deepEqual(defaultPartAdjustment("front_hair").scaleX, 1);
});

test("scales only the opaque drawing bounds around the original anchor using nearest pixels", () => {
  const original = pixels([[10, 20], [11, 20]]);
  const snapshot = original.slice();
  const transformed = transformPartPixels(original, {
    scaleX: 2, scaleY: 2, offsetX: 0, offsetY: 0, anchorX: 12, anchorY: 21,
  });
  const opaqueX = Array.from({ length: 64 }, (_, x) => x).filter((x) => transformed[(20 * 64 + x) * 4 + 3]);
  const opaqueY = Array.from({ length: 96 }, (_, y) => y).filter((y) => transformed[(y * 64 + 8) * 4 + 3]);
  assert.deepEqual(opaqueX, [8, 9, 10, 11]);
  assert.deepEqual(opaqueY, [19, 20]);
  assert.deepEqual(original, snapshot);
});

test("offset moves the transformed drawing and transparent parts stay transparent", () => {
  const original = pixels([[20, 30]]);
  const transformed = transformPartPixels(original, {
    scaleX: 1, scaleY: 1, offsetX: 3, offsetY: -2, anchorX: 20, anchorY: 30,
  });
  assert.equal(transformed[(28 * 64 + 23) * 4 + 3], 255);
  assert.equal(transformed[(30 * 64 + 20) * 4 + 3], 0);
  assert.deepEqual(transformPartPixels(new Uint8ClampedArray(64 * 96 * 4), defaultPartAdjustment("top")), new Uint8ClampedArray(64 * 96 * 4));
});

test("same-category parts keep independent adjustments", () => {
  const parts = new Map([
    ["acc-a", { id: "acc-a", themeId: "t", name: "A", category: "acc" as const, rarity: "N" as const, imageUrl: "/a.png", adjustment: { ...defaultPartAdjustment("acc"), scaleX: 0.8 } }],
    ["acc-b", { id: "acc-b", themeId: "t", name: "B", category: "acc" as const, rarity: "N" as const, imageUrl: "/b.png", adjustment: { ...defaultPartAdjustment("acc"), scaleX: 1.4 } }],
  ]);
  const adjustments = layerAdjustments({ slots: {}, acc: ["acc-a", "acc-b"] }, (id) => parts.get(id));
  assert.equal(adjustments["/a.png"]?.scaleX, 0.8);
  assert.equal(adjustments["/b.png"]?.scaleX, 1.4);
});
