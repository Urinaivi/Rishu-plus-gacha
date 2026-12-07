-- 10連最終枠を含む抽選を修復し、R以上が無いテーマでも引けるようにする。
drop function if exists draw_gacha(uuid, text, int, boolean);

create or replace function pick_rarity(p_theme text, p_slot text, p_min rarity, p_override jsonb default null) returns rarity
language plpgsql volatile set search_path = public as $$
declare rs rarity[]; ws float8[]; tot float8 := 0; x float8; i int;
begin
  select array_agg(a.rarity order by a.rarity), array_agg(a.w order by a.rarity) into rs, ws from (
    select g.rarity, coalesce((p_override ->> g.rarity::text)::float8, g.percent::float8) as w
    from gacha_rates g
    where g.slot = p_slot and g.rarity >= p_min
      and exists (select 1 from gacha_parts p where p.theme_id = p_theme and p.in_pool and p.rarity = g.rarity)
  ) a where a.w > 0;

  if rs is null then
    select array_agg(r order by r), array_agg(1.0::float8 order by r) into rs, ws from (
      select distinct rarity as r from gacha_parts where theme_id = p_theme and in_pool and rarity >= p_min
    ) d;
  end if;

  if rs is null then
    select array_agg(r order by r), array_agg(1.0::float8 order by r) into rs, ws from (
      select distinct rarity as r from gacha_parts where theme_id = p_theme and in_pool
    ) d;
  end if;

  if rs is null then raise exception 'no_items'; end if;
  for i in 1..array_length(ws, 1) loop tot := tot + ws[i]; end loop;
  x := rand01() * tot;
  for i in 1..array_length(ws, 1) loop x := x - ws[i]; if x < 0 then return rs[i]; end if; end loop;
  return rs[array_length(rs, 1)];
end $$;

create or replace function draw_gacha(p_request_id uuid, p_theme text, p_count int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid(); prof profiles%rowtype; prev jsonb; cost int; pity int; i int;
  g text; rar rarity; pid text; isnew boolean; ssrk text; pulls jsonb := '[]'::jsonb; res jsonb;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_count not in (1, 10) then raise exception 'invalid_count'; end if;
  select * into prof from profiles where id = uid for update;
  if not found then raise exception 'no_profile'; end if;
  select result into prev from draw_requests where user_id = uid and request_id = p_request_id;
  if found then return prev; end if;

  perform 1 from gacha_themes where id = p_theme and published and starts_at <= now() and (ends_at is null or ends_at > now());
  if not found then raise exception 'theme_unavailable'; end if;

  cost := case when p_count = 10 then 900 else 100 end;
  if prof.coins < cost then raise exception 'insufficient_coins'; end if;

  if not exists (select 1 from gacha_parts where theme_id = p_theme and in_pool) then raise exception 'no_items'; end if;

  pity := prof.pity_count;
  for i in 1..p_count loop
    if pity + 1 >= 100 then
      g := 'pity';
      if exists (select 1 from gacha_parts where theme_id = p_theme and in_pool and rarity = 'SSR') then rar := 'SSR';
      else rar := pick_rarity(p_theme, 'guaranteed', 'SSR'); end if;
    elsif p_count = 10 and i = 10 then
      g := 'rplus'; rar := pick_rarity(p_theme, 'guaranteed', 'R');
    else
      g := 'none'; rar := pick_rarity(p_theme, 'normal', 'N');
    end if;

    pid := pick_part(p_theme, rar);
    ssrk := case when rar = 'SSR' then (case when g = 'pity' then 'pity' else 'normal' end) end;
    pity := case when g = 'pity' then 0 else pity + 1 end;
    isnew := not exists (select 1 from user_items where user_id = uid and part_id = pid);

    insert into user_items (user_id, part_id, count) values (uid, pid, 1)
      on conflict (user_id, part_id) do update set count = user_items.count + 1;
    insert into draw_history (user_id, theme_id, part_id, rarity, is_free, guarantee, ssr_kind)
      values (uid, p_theme, pid, rar, false, g, ssrk);
    pulls := pulls || jsonb_build_object('item_id', pid, 'rarity', rar, 'is_new', isnew, 'guarantee', g);
  end loop;

  update profiles set coins = coins - cost, pity_count = pity where id = uid;
  insert into point_ledger (user_id, delta, reason) values (uid, -cost, case when p_count = 10 then 'draw_ten' else 'draw_single' end);
  res := jsonb_build_object('request_id', p_request_id, 'theme_id', p_theme, 'count', p_count, 'free', false, 'at', now(), 'pulls', pulls);
  insert into draw_requests (user_id, request_id, result) values (uid, p_request_id, res);
  delete from draw_history where user_id = uid and id not in (select id from draw_history where user_id = uid order by id desc limit 100);
  return res;
end $$;

revoke all on function draw_gacha(uuid, text, int) from public, anon;
grant execute on function draw_gacha(uuid, text, int) to authenticated;
