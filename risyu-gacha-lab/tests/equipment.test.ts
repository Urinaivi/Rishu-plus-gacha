import test from "node:test";
import assert from "node:assert/strict";
import { toggleItem, layerUrls, moveAcc, DEFAULT_EQUIPMENT, MAX_ACC, type Equipment } from "../src/lib/avatar/equipment.ts";
const mk = (id: string, category: any) => ({ id, themeId: "t", name: id, category, rarity: "N" as const, imageUrl: `/${id}.png` });
const get = (() => { const m = new Map(["top", "bottom", "onepiece", "bf", "bk"].map((x) => [x, mk(x, x === "bf" ? "front_hair" : x === "bk" ? "back_hair" : x)])); return (id: string) => m.get(id); })();

test("前髪と後ろ髪を組み合わせられる", () => {
  let e: Equipment = { slots: {}, acc: [] };
  e = toggleItem(e, mk("bf", "front_hair")).eq; e = toggleItem(e, mk("bk", "back_hair")).eq;
  assert.equal(e.slots.front_hair, "bf"); assert.equal(e.slots.back_hair, "bk");
});
test("ワンピース装備中はトップス・ボトムスを非表示、ボディは後ろ髪の上", () => {
  const e: Equipment = { slots: { back_hair: "bk", top: "top", bottom: "bottom", onepiece: "onepiece" }, acc: [] };
  assert.deepEqual(layerUrls(e, get), ["/bk.png", "/avatar/base_body.png", "/onepiece.png"]);
  assert.deepEqual(layerUrls({ slots: { top: "top", bottom: "bottom" }, acc: [] }, get), ["/avatar/base_body.png", "/top.png", "/bottom.png"]);
});
test("パーツごとのレイヤー値で背面から前面へ並ぶ", () => {
  const m = new Map([
    ["front", { ...mk("front", "top"), layerOrder: 150 }],
    ["back", { ...mk("back", "back_hair"), layerOrder: 5 }],
  ]);
  const g = (id: string) => m.get(id);
  assert.deepEqual(layerUrls({ slots: { back_hair: "back", top: "front" }, acc: [] }, g), ["/back.png", "/avatar/base_body.png", "/front.png"]);
});
test("アクセサリーは最大6個", () => {
  let e: Equipment = { slots: {}, acc: [] };
  for (let i = 0; i < 6; i++) e = toggleItem(e, mk("a" + i, "acc")).eq;
  const r = toggleItem(e, mk("a7", "acc")); assert.ok(r.error); assert.equal(r.eq.acc.length, MAX_ACC);
});
test("同じアイテムを選ぶと外れる／初期装備は目口前髪後ろ髪", () => {
  const e = toggleItem(DEFAULT_EQUIPMENT, mk("x", "top")).eq; assert.equal(toggleItem(e, mk("x", "top")).eq.slots.top, undefined);
  assert.equal(DEFAULT_EQUIPMENT.slots.eyes, "starter-eyes");
});

test("アクセサリーの重ね順を変更でき、描画順に反映される", () => {
  const m = new Map(["a1", "a2", "a3"].map((x) => [x, mk(x, "acc")]));
  const g = (id: string) => m.get(id);
  let e: Equipment = { slots: {}, acc: ["a1", "a2", "a3"] };
  e = moveAcc(e, "a1", "front"); assert.deepEqual(e.acc, ["a2", "a1", "a3"]);
  assert.deepEqual(layerUrls(e, g as never).slice(-3), ["/a2.png", "/a1.png", "/a3.png"]);
  assert.deepEqual(moveAcc(e, "a3", "front").acc, e.acc); assert.deepEqual(moveAcc(e, "a2", "back").acc, e.acc);
});
