import test from "node:test";
import assert from "node:assert/strict";
import { drawOne, drawMany, DEFAULT_RATES, RARITY_ORDER, ratesValid, type Item, type Rarity } from "../src/lib/gacha/engine.ts";

const rs: Rarity[] = ["N", "R", "SR", "SSR", "SECRET"];
const items: Item[] = rs.flatMap((r) => [1, 2].map((i) => ({ id: `${r}${i}`, themeId: "t", name: r, category: "acc" as const, rarity: r })));
function lcg(seed: number) { let s = seed; return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); }

test("排出率の合計は100%", () => {
  assert.ok(ratesValid(DEFAULT_RATES.normal)); assert.ok(ratesValid(DEFAULT_RATES.guaranteed));
});
test("10連最終枠でR以上が無ければ存在するレアリティへ補完", () => {
  const nOnly = items.filter((item) => item.rarity === "N");
  const { pulls } = drawMany(nOnly, DEFAULT_RATES, lcg(3), 10, 0);
  assert.equal(pulls[9].item.rarity, "N");
});

test("10連の最終枠はR以上", () => {
  for (let s = 1; s <= 500; s++) {
    const { pulls } = drawMany(items, DEFAULT_RATES, lcg(s), 10, 0);
    assert.ok(RARITY_ORDER[pulls[9].item.rarity] >= 1);
  }
});
test("100回目はSSR確定でリセット", () => {
  const r = drawOne(items, DEFAULT_RATES, lcg(1), { pityCount: 99, lastSlotOfTen: false });
  assert.equal(r.pull.item.rarity, "SSR"); assert.equal(r.pull.ssrKind, "pity"); assert.equal(r.pityCount, 0);
});
test("通常SSRでは天井カウントがリセットされない", () => {
  const ssrOnly = { normal: { N: 0, R: 0, SR: 0, SSR: 100, SECRET: 0 }, guaranteed: DEFAULT_RATES.guaranteed };
  const r = drawOne(items, ssrOnly, lcg(1), { pityCount: 10, lastSlotOfTen: false });
  assert.equal(r.pull.ssrKind, "normal"); assert.equal(r.pityCount, 11);
});
test("10連最終枠とSSR確定が重なればSSR確定を優先", () => {
  const { pulls, pityCount } = drawMany(items, DEFAULT_RATES, lcg(3), 10, 95);
  assert.equal(pulls[4].guarantee, "pity"); // 100回目は5枠目(95+5)
  assert.equal(pityCount, 5);
  const p2 = drawMany(items, DEFAULT_RATES, lcg(3), 10, 90);
  assert.equal(p2.pulls[9].guarantee, "pity"); assert.equal(p2.pulls[9].item.rarity, "SSR"); assert.equal(p2.pityCount, 0);
});
test("100連でSSRが最低1回出る", () => {
  let p = 0, ssr = 0;
  for (let i = 0; i < 10; i++) { const r = drawMany(items, DEFAULT_RATES, lcg(i + 50), 10, p); p = r.pityCount; ssr += r.pulls.filter((x) => x.item.rarity === "SSR").length; }
  assert.ok(ssr >= 1);
});
