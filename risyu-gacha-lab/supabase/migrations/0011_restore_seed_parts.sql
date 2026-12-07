-- 欠けた正式シードパーツを管理者が再生成する。
create or replace function admin_restore_seed_parts() returns int language plpgsql security definer set search_path = public as $$
declare restored int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;

  insert into gacha_themes (id,name,description,kind,starts_at,ends_at,sort_order,published) values
  ('strawberry','いちごスイーツ','ふわふわ甘いいちごのコーデ','event','2026-11-20T00:00:00+09:00','2026-12-31T23:59:59+09:00',0,true),
  ('winter','冬のふわふわ','あったかもこもこ冬支度','event','2026-12-01T00:00:00+09:00','2027-01-31T23:59:59+09:00',1,true),
  ('fantasy','ファンタジー','魔法とお姫様の物語','permanent','2026-01-01T00:00:00+09:00',null,2,true),
  ('classical','クラシカル','上品でレトロなお出かけ服','permanent','2026-01-01T00:00:00+09:00',null,3,true),
  ('starter','スターター',null,'permanent','2026-01-01T00:00:00+09:00',null,99,false)
  on conflict (id) do update set
    name = excluded.name,
    description = excluded.description,
    kind = excluded.kind,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    sort_order = excluded.sort_order,
    published = excluded.published;

  insert into gacha_parts (id,theme_id,name,category,rarity,image_path,sort_order,in_pool)
  select
    theme_id || '-' || i,
    theme_id,
    names[i + 1],
    categories[i + 1]::part_category,
    rarities[i + 1]::rarity,
    '/parts/' || theme_id || '-' || i || '.png',
    base_order + i,
    true
  from
    (values
      ('strawberry',0),
      ('winter',20),
      ('fantasy',40),
      ('classical',60)
    ) as themes(theme_id,base_order)
  cross join lateral generate_series(0,19) as g(i)
  cross join lateral (
    select
      array['ぱっつん前髪','ロングヘア','きらきらの目','ほんのりチーク','ふんわりブラウス','プリーツスカート','リボンシューズ','リボンカチューシャ','ハートのネックレス','ドレス','ティアラ','ロイヤルドレス','星のステッキ','にっこりお口','もこもこニット','ミニスカート','ブーツ','ミニバッグ','ツインテール','天使の羽'] as names,
      array['front_hair','back_hair','eyes','cheek','top','bottom','shoes','hair_acc','acc','onepiece','hair_acc','onepiece','acc','mouth','top','bottom','shoes','acc','back_hair','acc'] as categories,
      array['N','N','R','N','R','R','N','R','SR','SR','SSR','SSR','SSR','N','N','N','R','R','SR','SECRET'] as rarities
  ) as data
  on conflict (id) do update set
    theme_id = excluded.theme_id,
    name = excluded.name,
    category = excluded.category,
    rarity = excluded.rarity,
    image_path = excluded.image_path,
    sort_order = excluded.sort_order,
    in_pool = true;

  insert into gacha_parts (id,theme_id,name,category,rarity,image_path,sort_order,in_pool) values
    ('starter-eyes','starter','基本の目','eyes','N','/parts/starter-eyes.png',80,false),
    ('starter-mouth','starter','基本の口','mouth','N','/parts/starter-mouth.png',81,false),
    ('starter-front','starter','基本の前髪','front_hair','N','/parts/starter-front.png',82,false),
    ('starter-back','starter','基本の後ろ髪','back_hair','N','/parts/starter-back.png',83,false)
  on conflict (id) do update set
    theme_id = excluded.theme_id,
    name = excluded.name,
    category = excluded.category,
    rarity = excluded.rarity,
    image_path = excluded.image_path,
    sort_order = excluded.sort_order,
    in_pool = false;

  select count(*) into restored from gacha_parts where theme_id <> 'starter' and in_pool;
  return restored;
end $$;

revoke all on function admin_restore_seed_parts() from public, anon;
grant execute on function admin_restore_seed_parts() to authenticated;
