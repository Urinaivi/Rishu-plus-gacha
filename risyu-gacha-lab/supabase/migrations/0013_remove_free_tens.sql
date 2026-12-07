-- 無料10連機能を削除し、ガチャはコイン課金のみにする。
drop function if exists draw_gacha(uuid, text, int, boolean);

create function draw_gacha(p_request_id uuid, p_theme text, p_count int) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid := auth.uid(); prof profiles%rowtype; prev jsonb; cost int := 0; pity int; i int;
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

alter table profiles drop column if exists free_tens;

create or replace function admin_reset_user(p_user uuid) returns int language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select coins into c from profiles where id = p_user for update;
  if not found then raise exception 'no_user'; end if;
  delete from draw_requests where user_id = p_user;
  delete from draw_history where user_id = p_user;
  delete from user_items where user_id = p_user and part_id in (select id from gacha_parts where theme_id <> 'starter');
  delete from avatar_outfits where user_id = p_user;
  update avatar_equipment set equipment = '{"slots":{"eyes":"starter-eyes","mouth":"starter-mouth","front_hair":"starter-front","back_hair":"starter-back"},"acc":[]}' where user_id = p_user;
  update profiles set coins = 0, pity_count = 0 where id = p_user;
  if c > 0 then insert into point_ledger (user_id, delta, reason, created_by) values (p_user, -c, 'admin:reset_user', auth.uid()); end if;
  return 1;
end $$;

revoke all on function admin_reset_user(uuid) from public, anon;
grant execute on function admin_reset_user(uuid) to authenticated;
