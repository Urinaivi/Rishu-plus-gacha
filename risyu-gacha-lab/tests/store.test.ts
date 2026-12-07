import test from "node:test";
import assert from "node:assert/strict";
import { initialState, executeDraw, loadState } from "../src/lib/demo/store.ts";

test("不正な保存状態でも装備と所持データを安全な形で復元する", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => JSON.stringify({ owned: null, equipment: { slots: null, acc: null } }) },
  });
  try {
    const state = loadState();
    assert.deepEqual(state.owned, initialState().owned);
    assert.deepEqual(state.equipment, { slots: {}, acc: [] });
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});

test("1回100pt/10連900pt、不足時は引けない", () => {
  let s = initialState();
  let r = executeDraw(s, { requestId: "a", themeId: "fantasy", count: 1, useFree: false }); assert.equal(r.state.coins, 900);
  r = executeDraw(r.state, { requestId: "b", themeId: "fantasy", count: 10, useFree: false }); assert.equal(r.state.coins, 0);
  const e = executeDraw(r.state, { requestId: "c", themeId: "fantasy", count: 1, useFree: false }); assert.equal(e.error, "insufficient_coins");
});
test("無料10連×10回、コイン不変、天井に含まれる", () => {
  let s = initialState();
  for (let i = 0; i < 10; i++) { const r = executeDraw(s, { requestId: "f" + i, themeId: "winter", count: 10, useFree: true }); assert.ok(!r.error); s = r.state; }
  assert.equal(s.coins, 1000); assert.equal(s.freeTens, 0);
  assert.equal(s.history.length, 100);
  assert.ok(s.history.some((h) => h.rarity === "SSR")); // 100回でSSR確定
  assert.equal(executeDraw(s, { requestId: "x", themeId: "winter", count: 10, useFree: true }).error, "no_free_ticket");
});
test("同じrequestIdの再送は二重消費しない", () => {
  const s = initialState();
  const a = executeDraw(s, { requestId: "dup", themeId: "fantasy", count: 10, useFree: false });
  const b = executeDraw(a.state, { requestId: "dup", themeId: "fantasy", count: 10, useFree: false });
  assert.equal(b.replay, true); assert.equal(b.state.coins, 100); assert.deepEqual(b.result, a.result);
});
test("天井はイベント・常設をまたいで共通", () => {
  let s = initialState(); s.coins = 100000;
  const themes = ["strawberry", "fantasy"];
  for (let i = 0; i < 10; i++) s = executeDraw(s, { requestId: "p" + i, themeId: themes[i % 2], count: 10, useFree: false }).state;
  const pityHits = s.history.filter((h) => h.guarantee === "pity");
  assert.equal(pityHits.length, 1); assert.equal(s.pity, 0);
});
