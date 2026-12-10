// Node単体でTSをテストするため、拡張子を補った一時コピーで実行する
import { cpSync, rmSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path"; import { spawnSync } from "node:child_process";
const d = mkdtempSync(join(tmpdir(), "gacha-"));
cpSync("src", join(d, "src"), { recursive: true }); cpSync("tests", join(d, "tests"), { recursive: true });
for (const f of ["src/lib/demo/store.ts", "src/lib/gacha/demoData.ts", "src/lib/avatar/equipment.ts", "src/lib/avatar/adjustment.ts", "src/lib/composition.ts", "src/lib/crop.ts", "src/lib/sprite.ts"]) {
  const p = join(d, f); writeFileSync(p, readFileSync(p, "utf8").replace(/from "(\.\.?\/[^"]+)"/g, 'from "$1.ts"'));
}
const r = spawnSync("node", ["--experimental-strip-types", "--test", "tests/engine.test.ts", "tests/store.test.ts", "tests/equipment.test.ts", "tests/adjustment.test.ts", "tests/sprite.test.ts", "tests/fx.test.ts", "tests/image.test.ts", "tests/composition.test.ts", "tests/crop.test.ts"], { cwd: d, stdio: "inherit" });
rmSync(d, { recursive: true, force: true }); process.exit(r.status ?? 1);
