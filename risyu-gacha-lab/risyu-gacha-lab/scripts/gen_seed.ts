// デモ用カタログからSQLシードを生成: node --experimental-strip-types scripts/gen_seed.ts > supabase/migrations/0003_seed.sql
import { THEMES, ITEMS, STARTER_ITEMS } from "../src/lib/gacha/demoData.ts";
const q = (s: string | null) => (s === null ? "null" : `'${s.replace(/'/g, "''")}'`);
const out: string[] = ["-- 自動生成。scripts/gen_seed.ts"];
out.push(`insert into gacha_themes (id,name,description,kind,starts_at,ends_at,sort_order,published) values`);
const th = THEMES.map((t, i) => `(${q(t.id)},${q(t.name)},${q(t.description)},${q(t.kind)},${q(t.startsAt)},${q(t.endsAt)},${i},true)`);
th.push(`('starter','スターター',null,'permanent','2026-01-01T00:00:00+09:00',null,99,false)`);
out.push(th.join(",\n") + "\non conflict (id) do nothing;");
out.push(`insert into gacha_parts (id,theme_id,name,category,rarity,image_path,sort_order,in_pool) values`);
out.push([...ITEMS, ...STARTER_ITEMS].map((p, i) => `(${q(p.id)},${q(p.themeId)},${q(p.name)},'${p.category}','${p.rarity}',${q(p.imageUrl ?? null)},${i},${p.themeId === "starter" ? "false" : "true"})`).join(",\n") + "\non conflict (id) do nothing;");
out.push(`insert into gacha_rates (slot,rarity,percent) values
('normal','N',60),('normal','R',28),('normal','SR',8.9),('normal','SSR',3),('normal','SECRET',0.1),
('guaranteed','N',0),('guaranteed','R',80),('guaranteed','SR',16.8),('guaranteed','SSR',3),('guaranteed','SECRET',0.2)
on conflict do nothing;`);
console.log(out.join("\n"));
