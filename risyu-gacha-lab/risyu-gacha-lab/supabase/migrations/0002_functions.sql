create extension if not exists pgcrypto with schema extensions;

-- 暗号論的乱数 [0,1)（53bit）。random()は使わない
create function rand01() returns float8 language sql volatile set search_path = extensions, public as
$$ select ((('x' || encode(gen_random_bytes(7), 'hex'))::bit(56)::bigint) >> 3)::float8 / 9007199254740992.0 $$;

create function pick_rarity(p_theme text, p_slot text, p_min rarity, p_override jsonb default null) returns rarity
language plpgsql volatile set search_path = public as $$
declare rs rarity[]; ws float8[]; tot float8 := 0; x float8; i int;
begin
  select array_agg(a.rarity order by a.rarity), array_agg(a.w order by a.rarity) into rs, ws from (
    select g.rarity, coalesce((p_override ->> g.rarity::text)::float8, g.percent::float8) as w
    from gacha_rates g
    where g.slot = p_slot and g.rarity >= p_min
      and exists (select 1 from gacha_parts p where p.theme_id = p_theme and p.in_pool and p.rarity = g.rarity)
  ) a where a.w > 0;
  if rs is null then  -- 設定したレアリティに該当アイテムが無い場合は、存在するR以上から均等
    select array_agg(r order by r), array_agg(1.0::float8 order by r) into rs, ws from (
      select distinct rarity as r from gacha_parts where theme_id = p_theme and in_pool and rarity >= p_min) d;
  end if;
  if rs is null then raise exception 'no_items'; end if;
  for i in 1..array_length(ws, 1) loop tot := tot + ws[i]; end loop;
  x := rand01() * tot;
  for i in 1..array_length(ws, 1) loop x := x - ws[i]; if x < 0 then return rs[i]; end if; end loop;
  return rs[array_length(rs, 1)];
end $$;

create function pick_part(p_theme text, p_rarity rarity) returns text language plpgsql volatile set search_path = public as $$
declare n int; idx int; pid text;
begin
  select count(*) into n from gacha_parts where theme_id = p_theme and in_pool and rarity = p_rarity;
  if n = 0 then raise exception 'no_items'; end if;
  idx := floor(rand01() * n)::int;
  select id into pid from gacha_parts where theme_id = p_theme and in_pool and rarity = p_rarity order by sort_order, id offset idx limit 1;
  return pid;
end $$;

-- ガチャ実行：残高・無料枠・天井・所持・履歴を1トランザクションで更新。profile行ロックで同時実行を直列化。
create function draw_gacha(p_request_id uuid, p_theme text, p_count int, p_use_free boolean) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid(); prof profiles%rowtype; prev jsonb; cost int := 0; pity int; i int; n int;
  g text; rar rarity; pid text; isnew boolean; ssrk text; pulls jsonb := '[]'::jsonb; res jsonb;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_count not in (1, 10) then raise exception 'invalid_count'; end if;
  select * into prof from profiles where id = uid for update;
  if not found then raise exception 'no_profile'; end if;
  select result into prev from draw_requests where user_id = uid and request_id = p_request_id;
  if found then return prev; end if;  -- 再送：保存済みの結果を返す（二重消費・二重付与なし）
  perform 1 from gacha_themes where id = p_theme and published and starts_at <= now() and (ends_at is null or ends_at > now());
  if not found then raise exception 'theme_unavailable'; end if;
  if p_use_free then
    if p_count <> 10 or prof.free_tens < 1 then raise exception 'no_free_ticket'; end if;
  else
    cost := case when p_count = 10 then 900 else 100 end;
    if prof.coins < cost then raise exception 'insufficient_coins'; end if;
  end if;
  pity := prof.pity_count;
  for i in 1..p_count loop
    n := pity + 1;
    if n >= 100 then
      g := 'pity';
      if exists (select 1 from gacha_parts where theme_id = p_theme and in_pool and rarity = 'SSR') then rar := 'SSR';
      else rar := pick_rarity(p_theme, 'guaranteed', 'SSR'); end if;
    elsif p_count = 10 and i = 10 then g := 'rplus'; rar := pick_rarity(p_theme, 'guaranteed', 'R');
    else g := 'none'; rar := pick_rarity(p_theme, 'normal', 'N'); end if;
    pid := pick_part(p_theme, rar);
    ssrk := case when rar = 'SSR' then (case when g = 'pity' then 'pity' else 'normal' end) end;
    pity := case when g = 'pity' then 0 else n end;  -- 通常SSRではリセットしない
    isnew := not exists (select 1 from user_items where user_id = uid and part_id = pid);
    insert into user_items (user_id, part_id, count) values (uid, pid, 1)
      on conflict (user_id, part_id) do update set count = user_items.count + 1;
    insert into draw_history (user_id, theme_id, part_id, rarity, is_free, guarantee, ssr_kind)
      values (uid, p_theme, pid, rar, p_use_free, g, ssrk);
    pulls := pulls || jsonb_build_object('item_id', pid, 'rarity', rar, 'is_new', isnew, 'guarantee', g);
  end loop;
  update profiles set coins = coins - cost, free_tens = free_tens - (case when p_use_free then 1 else 0 end), pity_count = pity where id = uid;
  insert into point_ledger (user_id, delta, reason) values (uid, -cost, case when p_use_free then 'free_ten' when p_count = 10 then 'draw_ten' else 'draw_single' end);
  res := jsonb_build_object('request_id', p_request_id, 'theme_id', p_theme, 'count', p_count, 'free', p_use_free, 'at', now(), 'pulls', pulls);
  insert into draw_requests (user_id, request_id, result) values (uid, p_request_id, res);
  delete from draw_history where user_id = uid and id not in (select id from draw_history where user_id = uid order by id desc limit 100);
  return res;
end $$;

create function admin_grant_coins(p_user uuid, p_amount int, p_reason text) returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_amount = 0 or coalesce(trim(p_reason), '') = '' then raise exception 'invalid_arguments'; end if;
  update profiles set coins = coins + p_amount where id = p_user returning coins into v;  -- 負になるとCHECKで失敗
  if not found then raise exception 'no_user'; end if;
  insert into point_ledger (user_id, delta, reason, created_by) values (p_user, p_amount, 'admin:' || p_reason, auth.uid());
  return v;
end $$;

-- テスト抽選：通常のコイン・所持・天井・履歴には一切触れない。結果はtest_draw_historyにのみ保存。
create function admin_test_draw(p_theme text, p_count int, p_override jsonb default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare i int; n int; pity int := 0; rar rarity; batch uuid := gen_random_uuid(); counts jsonb := '{}'::jsonb; pity_hits int := 0; r text;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_count < 1 or p_count > 10000 then raise exception 'invalid_count'; end if;
  for i in 1..p_count loop
    n := pity + 1;
    if n >= 100 then rar := 'SSR'; pity := 0; pity_hits := pity_hits + 1;
      if not exists (select 1 from gacha_parts where theme_id = p_theme and in_pool and rarity = 'SSR') then rar := pick_rarity(p_theme, 'guaranteed', 'SSR'); end if;
    elsif i % 10 = 0 then rar := pick_rarity(p_theme, 'guaranteed', 'R'); pity := n;
    else rar := pick_rarity(p_theme, 'normal', 'N', p_override); pity := n; end if;
    counts := jsonb_set(counts, array[rar::text], to_jsonb(coalesce((counts ->> rar::text)::int, 0) + 1));
  end loop;
  for r in select jsonb_object_keys(counts) loop
    insert into test_draw_history (admin_id, batch_id, theme_id, rarity, n, params) values (auth.uid(), batch, p_theme, r::rarity, (counts ->> r)::int, jsonb_build_object('count', p_count, 'override', p_override));
  end loop;
  return jsonb_build_object('batch_id', batch, 'total', p_count, 'counts', counts, 'pity_hits', pity_hits);
end $$;

-- 管理者が事前作成したアカウントにプロフィール・スターターパーツ・初期装備を付与（無料10連×10回は列の既定値）
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, nickname) values (new.id, coalesce(new.raw_user_meta_data ->> 'nickname', split_part(new.email, '@', 1)));
  insert into user_items (user_id, part_id) select new.id, id from gacha_parts where theme_id = 'starter';
  insert into avatar_equipment (user_id, equipment) values (new.id,
    '{"slots":{"eyes":"starter-eyes","mouth":"starter-mouth","front_hair":"starter-front","back_hair":"starter-back"},"acc":[]}');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- 実行権限：内部関数は外部から呼べない。RPCはログイン済みのみ。
revoke all on function rand01(), pick_rarity(text, text, rarity, jsonb), pick_part(text, rarity),
  draw_gacha(uuid, text, int, boolean), admin_grant_coins(uuid, int, text), admin_test_draw(text, int, jsonb) from public, anon;
grant execute on function draw_gacha(uuid, text, int, boolean), admin_grant_coins(uuid, int, text), admin_test_draw(text, int, jsonb) to authenticated;
