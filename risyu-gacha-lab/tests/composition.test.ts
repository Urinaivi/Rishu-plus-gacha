import test from "node:test";
import assert from "node:assert/strict";
import { composition, sortByRarity } from "../src/lib/composition.ts";

const p = (id: string, rarity: "N" | "R" | "SSR" | "SECRET", category: "top" | "eyes") => ({ id, rarity, category });
const parts = [p("a", "N", "top"), p("b", "SSR", "eyes"), p("c", "N", "top"), p("d", "SECRET", "top")];

test("レアリティの高い順に並べ、同じレアリティは元の順番を保つ", () => {
  assert.deepEqual(sortByRarity(parts).map((x) => x.id), ["d", "b", "a", "c"]);
  assert.equal(parts[0].id, "a");
});
test("レアリティとカテゴリの個数と割合を出す", () => {
  const r = composition(parts, ["eyes", "top"]);
  assert.deepEqual(r.rarity.map((s) => [s.key, s.count, s.percent]), [["SECRET", 1, 25], ["SSR", 1, 25], ["SR", 0, 0], ["R", 0, 0], ["N", 2, 50]]);
  assert.deepEqual(r.category.map((s) => [s.key, s.percent]), [["eyes", 25], ["top", 75]]);
  assert.equal(composition([], ["top"]).rarity[0].percent, 0);
});
