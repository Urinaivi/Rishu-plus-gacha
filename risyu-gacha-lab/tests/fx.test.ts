import test from "node:test";
import assert from "node:assert/strict";
import { FX, particle } from "../src/lib/fx.ts";
test("レアリティが上がるほど演出が長く派手になる", () => {
  const o = ["N", "R", "SR", "SSR", "SECRET"] as const;
  for (let i = 1; i < o.length; i++) { assert.ok(FX[o[i]].introMs > FX[o[i - 1]].introMs); assert.ok(FX[o[i]].particles > FX[o[i - 1]].particles); }
  assert.ok(!FX.SR.flash && FX.SSR.flash && FX.SECRET.flash);
  assert.ok(FX.SECRET.rainbow && !FX.SSR.rainbow); assert.notEqual(FX.SSR.banner, FX.SECRET.banner);
});
test("演出時間は操作不能にならない長さ(2秒以内)で、粒子は決定的", () => {
  for (const f of Object.values(FX)) assert.ok(f.introMs <= 2000);
  assert.deepEqual(particle(5, 10), particle(5, 10));
});
