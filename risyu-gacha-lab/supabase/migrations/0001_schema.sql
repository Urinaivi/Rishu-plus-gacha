-- Risyu+ Gacha Lab スキーマ（専用Supabaseプロジェクト用）。SQL Editorで 0001 → 0002 → 0003 の順に実行。
create type rarity as enum ('N','R','SR','SSR','SECRET');  -- 定義順 = レア度順（比較に使用）
create type part_category as enum ('back_hair','front_hair','eyes','mouth','cheek','top','bottom','onepiece','shoes','hair_acc','acc');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null, role text not null default 'user' check (role in ('user','admin')),
  coins integer not null default 0 check (coins >= 0),
  free_tens integer not null default 10 check (free_tens >= 0),               -- 初回無料10連×10回。プロフィール作成時に1度だけ付与
  pity_count integer not null default 0 check (pity_count between 0 and 99),  -- 全テーマ共通
  created_at timestamptz not null default now()
);
create table gacha_themes (
  id text primary key, name text not null, description text,
  kind text not null check (kind in ('event','permanent')), image_url text,
  starts_at timestamptz not null, ends_at timestamptz, sort_order int not null default 0, published boolean not null default false
);
create table gacha_parts (
  id text primary key, theme_id text not null references gacha_themes on delete restrict,
  name text not null, description text, category part_category not null, rarity rarity not null,
  image_path text, layer_order int not null default 0, in_pool boolean not null default true, sort_order int not null default 0
);
create index on gacha_parts(theme_id, rarity);
create table gacha_rates (  -- 通常枠(normal)と10連最終枠(guaranteed)を区別
  slot text not null check (slot in ('normal','guaranteed')), rarity rarity not null,
  percent numeric(7,4) not null check (percent >= 0), primary key (slot, rarity)
);
create table point_ledger (
  id bigserial primary key, user_id uuid not null references profiles on delete cascade,
  delta integer not null, reason text not null, created_by uuid, created_at timestamptz not null default now()
);
create table draw_requests (  -- 冪等性：同一(user, request)は1回だけ処理
  user_id uuid not null references profiles on delete cascade, request_id uuid not null,
  result jsonb not null, created_at timestamptz not null default now(), primary key (user_id, request_id)
);
create table draw_history (
  id bigserial primary key, user_id uuid not null references profiles on delete cascade,
  theme_id text not null references gacha_themes, part_id text not null references gacha_parts,
  rarity rarity not null, is_free boolean not null, guarantee text not null default 'none' check (guarantee in ('none','rplus','pity')),
  ssr_kind text check (ssr_kind in ('normal','pity')), created_at timestamptz not null default now()
);
create index on draw_history(user_id, id desc);
create table user_items (user_id uuid references profiles on delete cascade, part_id text references gacha_parts, count int not null default 1, primary key (user_id, part_id));
create table avatar_equipment (user_id uuid primary key references profiles on delete cascade, equipment jsonb not null);
create table avatar_outfits (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, name text not null, equipment jsonb not null, created_at timestamptz default now());
create table albums (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, image_path text not null, meta jsonb, created_at timestamptz default now());
-- テスト抽選の結果は通常履歴と完全に別テーブル
create table test_draw_history (id bigserial primary key, admin_id uuid not null, batch_id uuid not null, theme_id text, rarity rarity not null, n int not null, params jsonb, created_at timestamptz default now());

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

alter table profiles enable row level security; alter table gacha_themes enable row level security;
alter table gacha_parts enable row level security; alter table gacha_rates enable row level security;
alter table point_ledger enable row level security; alter table draw_requests enable row level security;
alter table draw_history enable row level security; alter table user_items enable row level security;
alter table avatar_equipment enable row level security; alter table avatar_outfits enable row level security;
alter table albums enable row level security; alter table test_draw_history enable row level security;

-- 読み取り：本人の行のみ（管理者は全員分）。残高・天井・所持・履歴にはINSERT/UPDATEポリシーを作らない＝直接書き込み不可。
create policy profile_read on profiles for select using (id = auth.uid() or is_admin());
create policy themes_read on gacha_themes for select using (published or is_admin());
create policy parts_read on gacha_parts for select using (auth.uid() is not null);
create policy rates_read on gacha_rates for select using (is_admin());
create policy ledger_read on point_ledger for select using (user_id = auth.uid() or is_admin());
create policy req_read on draw_requests for select using (user_id = auth.uid());
create policy hist_read on draw_history for select using (user_id = auth.uid() or is_admin());
create policy items_read on user_items for select using (user_id = auth.uid() or is_admin());
create policy equip_rw on avatar_equipment for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy outfit_rw on avatar_outfits for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy album_own on albums for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy testdraw_read on test_draw_history for select using (is_admin());
-- 管理者のみ書き込み可（DB側で検証）
create policy themes_admin on gacha_themes for all using (is_admin()) with check (is_admin());
create policy parts_admin on gacha_parts for all using (is_admin()) with check (is_admin());
create policy rates_admin on gacha_rates for all using (is_admin()) with check (is_admin());

-- Storage（正式画像・スプライト用）。専用バケット
insert into storage.buckets (id, name, public) values ('parts', 'parts', true) on conflict do nothing;
create policy parts_img_read on storage.objects for select using (bucket_id = 'parts');
create policy parts_img_admin on storage.objects for all using (bucket_id = 'parts' and is_admin()) with check (bucket_id = 'parts' and is_admin());
