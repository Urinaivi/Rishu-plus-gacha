import test from "node:test";
import assert from "node:assert/strict";
import { checkPartFile, isGifSrc } from "../src/lib/image.ts";
import { resolveDefaultEquipment, defaultLayerOrder, tryOn } from "../src/lib/avatar/equipment.ts";

const gif = (w: number, h: number) => new Uint8Array([...Buffer.from("GIF89a"), w & 255, w >> 8, h & 255, h >> 8]);

test("PNGとGIFを中身で判定し、他の形式や大きすぎる画像は拒否する", () => {
  assert.deepEqual(checkPartFile(gif(64, 96), 100), { ok: true, type: "gif" });
  assert.deepEqual(checkPartFile(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 100), { ok: true, type: "png" });
  assert.equal(checkPartFile(new Uint8Array([0xff, 0xd8, 0xff]), 100).ok, false);
  assert.equal(checkPartFile(gif(64, 96), 3 * 1024 * 1024).ok, false);
  assert.equal(checkPartFile(gif(2000, 96), 100).ok, false);
});
test("GIFのURLだけをGIF扱いする", () => {
  assert.ok(isGifSrc("https://x.test/parts/items/a.gif"));
  assert.ok(isGifSrc("data:image/gif;base64,AAAA"));
  assert.equal(isGifSrc("/parts/a.png"), false);
});
test("初期装備は存在するスターターパーツだけを使う", () => {
  const starter = [{ id: "e2", themeId: "starter", name: "目2", category: "eyes" as const, rarity: "N" as const }];
  assert.deepEqual(resolveDefaultEquipment({ slots: { eyes: "e2", mouth: "deleted", top: "e2" }, acc: ["e2"] }, starter), { slots: { eyes: "e2" }, acc: [] });
});
test("シューズは頬より手前、トップス・ワンピースより奥", () => {
  assert.ok(defaultLayerOrder("cheek") < defaultLayerOrder("shoes"));
  assert.ok(defaultLayerOrder("shoes") < defaultLayerOrder("onepiece"));
  assert.ok(defaultLayerOrder("shoes") < defaultLayerOrder("top"));
});

test("ワンピース中にトップスを試すと、ワンピースが外れて表示される", () => {
  const top = { id: "t1", themeId: "x", name: "t", category: "top" as const, rarity: "N" as const };
  assert.deepEqual(tryOn({ slots: { onepiece: "o1" }, acc: [] }, top).eq.slots, { top: "t1" });
});
