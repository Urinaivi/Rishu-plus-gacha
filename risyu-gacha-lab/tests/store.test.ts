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

const bonus = (r: ReturnType<typeof executeDraw>) => r.result!.pulls.reduce((sum, p) => sum + (p.points ?? 0), 0);
test("1回100pt/10連900pt、不足時は引けない", () => {
  let s = initialState();
  let r = executeDraw(s, { requestId: "a", themeId: "fantasy", count: 1 }); assert.equal(r.state.coins, 900 + bonus(r));
  r = { ...r, state: { ...r.state, coins: 900 } };
  r = executeDraw(r.state, { requestId: "b", themeId: "fantasy", count: 10 }); assert.equal(r.state.coins, bonus(r));
  const e = executeDraw({ ...r.state, coins: 99 }, { requestId: "c", themeId: "fantasy", count: 1 }); assert.equal(e.error, "insufficient_coins");
});
test("同じrequestIdの再送は二重消費しない", () => {
  const s = initialState();
  const a = executeDraw(s, { requestId: "dup", themeId: "fantasy", count: 10 });
  const b = executeDraw(a.state, { requestId: "dup", themeId: "fantasy", count: 10 });
  assert.equal(b.replay, true); assert.equal(b.state.coins, 100 + bonus(a)); assert.deepEqual(b.result, a.result);
});
test("天井はイベント・常設をまたいで共通", () => {
  let s = initialState(); s.coins = 100000;
  const themes = ["strawberry", "fantasy"];
  for (let i = 0; i < 10; i++) s = executeDraw(s, { requestId: "p" + i, themeId: themes[i % 2], count: 10 }).state;
  const pityHits = s.history.filter((h) => h.guarantee === "pity");
  assert.equal(pityHits.length, 1); assert.equal(s.pity, 0);
});

test("ダブりはレアリティに応じたポイントに変換される", () => {
  const s = initialState(); s.coins = 900;
  const r = executeDraw(s, { requestId: "dupe", themeId: "fantasy", count: 10 }, () => 0);
  const points = r.result!.pulls.map((p) => p.points);
  assert.equal(points[0], 0);
  assert.ok(points.slice(1, 9).every((p) => p === 10));
  assert.equal(r.state.coins, points.reduce((a, b) => a! + b!, 0));
});
