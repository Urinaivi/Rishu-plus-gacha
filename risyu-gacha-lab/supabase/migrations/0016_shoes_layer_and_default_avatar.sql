-- シューズのレイヤー変更と、管理者が設定できる初期アバター。SQL Editorに全文を貼って1回実行する。

-- 1) 登録済みのシューズを、頬より手前・ワンピース/トップスより奥(65)へ移動
update gacha_parts set layer_order = 65 where category = 'shoes';

-- 2) 初期アバター（1行だけのテーブル）
create table avatar_defaults (id boolean primary key default true check (id), equipment jsonb not null);
insert into avatar_defaults (equipment) values
  ('{"slots":{"eyes":"starter-eyes","mouth":"starter-mouth","front_hair":"starter-front","back_hair":"starter-back"},"acc":[]}');
alter table avatar_defaults enable row level security;
create policy avatar_defaults_read on avatar_defaults for select to authenticated using (true);
revoke all on avatar_defaults from anon, authenticated;
grant select on avatar_defaults to authenticated;

-- 削除されたパーツを除いた初期装備を返す
create function default_equipment() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('slots', coalesce((
    select jsonb_object_agg(s.key, s.value)
    from avatar_defaults d
    cross join lateral jsonb_each_text(d.equipment -> 'slots') s
    join gacha_parts p on p.id = s.value and p.theme_id = 'starter' and p.category::text = s.key
  ), '{}'::jsonb), 'acc', '[]'::jsonb)
$$;

create function admin_set_default_equipment(p_slots jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'object' then raise exception 'invalid_arguments'; end if;
  if exists (
    select 1 from jsonb_each_text(p_slots) s
    where s.key in ('acc', 'hair_acc') or not exists (
      select 1 from gacha_parts p where p.id = s.value and p.theme_id = 'starter' and p.category::text = s.key)
  ) then raise exception 'invalid_part'; end if;

  insert into avatar_defaults (id, equipment) values (true, jsonb_build_object('slots', p_slots, 'acc', '[]'::jsonb))
    on conflict (id) do update set equipment = excluded.equipment;
  -- 未所持だとお着換えで保存できないため、後から追加したスターターパーツも全員に配る
  insert into user_items (user_id, part_id)
    select pr.id, p.id from profiles pr cross join gacha_parts p where p.theme_id = 'starter'
    on conflict (user_id, part_id) do nothing;
  return default_equipment();
end $$;

-- 3) 新規アカウント作成とユーザーリセットで、設定した初期装備を使う
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, nickname) values (new.id, coalesce(new.raw_user_meta_data ->> 'nickname', split_part(new.email, '@', 1)));
  insert into user_items (user_id, part_id) select new.id, id from gacha_parts where theme_id = 'starter';
  insert into avatar_equipment (user_id, equipment) values (new.id, default_equipment());
  return new;
end $$;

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
  update avatar_equipment set equipment = default_equipment() where user_id = p_user;
  update profiles set coins = 0, pity_count = 0 where id = p_user;
  if c > 0 then insert into point_ledger (user_id, delta, reason, created_by) values (p_user, -c, 'admin:reset_user', auth.uid()); end if;
  return 1;
end $$;

revoke all on function default_equipment(), admin_set_default_equipment(jsonb), admin_reset_user(uuid) from public, anon;
grant execute on function admin_set_default_equipment(jsonb), admin_reset_user(uuid) to authenticated;
