-- Risyu+ Gacha Lab 初期スキーマ（専用Supabaseプロジェクト用）
create type rarity as enum ('N','R','SR','SSR','SECRET');
create type part_category as enum ('back_hair','front_hair','eyes','mouth','cheek','top','bottom','onepiece','shoes','hair_acc','acc');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null, role text not null default 'user' check (role in ('user','admin')),
  coins integer not null default 0 check (coins >= 0),
  free_tens integer not null default 10 check (free_tens >= 0),     -- 無料10連の残数(初回付与)
  pity_count integer not null default 0 check (pity_count between 0 and 99), -- 全テーマ共通
  created_at timestamptz not null default now()
);
create table gacha_themes (
  id uuid primary key default gen_random_uuid(), name text not null, description text,
  kind text not null check (kind in ('event','permanent')), image_url text,
  starts_at timestamptz not null, ends_at timestamptz, sort_order int not null default 0,
  published boolean not null default false
);
create table gacha_parts (
  id uuid primary key default gen_random_uuid(), theme_id uuid not null references gacha_themes on delete restrict,
  name text not null, description text, category part_category not null, rarity rarity not null,
  image_path text, layer_order int not null default 0, in_pool boolean not null default true, sort_order int not null default 0
);
create index on gacha_parts(theme_id, rarity);
create table gacha_rates (  -- 通常枠と確定枠を区別
  slot text not null check (slot in ('normal','guaranteed')), rarity rarity not null,
  percent numeric(7,4) not null check (percent >= 0), primary key (slot, rarity)
);
create table point_ledger (
  id bigserial primary key, user_id uuid not null references profiles on delete cascade,
  delta integer not null, reason text not null, created_by uuid, created_at timestamptz not null default now()
);
create table draw_requests ( -- 冪等性：同一(user, request)は1回だけ処理
  user_id uuid not null references profiles on delete cascade, request_id uuid not null,
  result jsonb not null, created_at timestamptz not null default now(), primary key (user_id, request_id)
);
create table draw_history (
  id bigserial primary key, user_id uuid not null references profiles on delete cascade,
  theme_id uuid not null references gacha_themes, part_id uuid not null references gacha_parts,
  rarity rarity not null, is_free boolean not null, guarantee text not null default 'none' check (guarantee in ('none','rplus','pity')),
  ssr_kind text check (ssr_kind in ('normal','pity')), created_at timestamptz not null default now()
);
create index on draw_history(user_id, created_at desc);
create table user_items (user_id uuid references profiles on delete cascade, part_id uuid references gacha_parts, count int not null default 1, primary key (user_id, part_id));
create table avatar_equipment (user_id uuid primary key references profiles on delete cascade, equipment jsonb not null default '{}');
create table avatar_outfits (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, name text not null, equipment jsonb not null);
create table albums (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, image_path text not null, meta jsonb, created_at timestamptz default now());
-- テスト抽選は通常履歴と完全に別テーブル
create table test_draw_history (id bigserial primary key, admin_id uuid not null, batch_id uuid not null, rarity rarity not null, part_id uuid, params jsonb, created_at timestamptz default now());

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

-- RLS：本人の行のみ参照可。書き込み（残高・天井・所持・履歴）はサーバー関数/service roleのみ
alter table profiles enable row level security; alter table gacha_themes enable row level security;
alter table gacha_parts enable row level security; alter table gacha_rates enable row level security;
alter table point_ledger enable row level security; alter table draw_requests enable row level security;
alter table draw_history enable row level security; alter table user_items enable row level security;
alter table avatar_equipment enable row level security; alter table avatar_outfits enable row level security;
alter table albums enable row level security; alter table test_draw_history enable row level security;

create policy own_profile_read on profiles for select using (id = auth.uid() or is_admin());
create policy themes_read on gacha_themes for select using (published or is_admin());
create policy parts_read on gacha_parts for select using (auth.uid() is not null);
create policy rates_admin on gacha_rates for select using (is_admin());
create policy ledger_read on point_ledger for select using (user_id = auth.uid() or is_admin());
create policy req_read on draw_requests for select using (user_id = auth.uid());
create policy hist_read on draw_history for select using (user_id = auth.uid() or is_admin());
create policy items_read on user_items for select using (user_id = auth.uid() or is_admin());
create policy equip_rw on avatar_equipment for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy outfit_rw on avatar_outfits for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy album_own on albums for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy testdraw_admin on test_draw_history for select using (is_admin());
-- 管理者の書き込みはサーバー(Route Handler)でrole検証後、service roleで実行する。
-- 次段階で draw_gacha(user, request_id, theme, count, use_free) をplpgsqlのRPCとして追加予定
-- （profiles行ロック → 残高/無料枠/天井更新 → 履歴・所持・draw_requests保存を1トランザクションで実施）。
