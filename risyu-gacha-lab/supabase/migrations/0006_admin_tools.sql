-- 管理者ツール：強制排出（テスト専用）とリセット。いずれも管理者のみ、サーバー側で検証。
-- 強制排出は通常のコイン・所持・天井・履歴に一切触れず、test_draw_history にのみ記録する。
create function admin_force_draw(p_theme text, p_part text default null, p_rarity rarity default null, p_count int default 1) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare batch uuid := gen_random_uuid(); i int; pid text; rar rarity; items jsonb := '[]'::jsonb;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_count < 1 or p_count > 100 then raise exception 'invalid_count'; end if;
  if (p_part is null) = (p_rarity is null) then raise exception 'specify_part_or_rarity'; end if;
  for i in 1..p_count loop
    if p_part is not null then
      select id, rarity into pid, rar from gacha_parts where id = p_part and theme_id = p_theme;
      if not found then raise exception 'no_items'; end if;
    else
      rar := p_rarity; pid := pick_part(p_theme, rar);
    end if;
    items := items || jsonb_build_object('item_id', pid, 'rarity', rar);
    insert into test_draw_history (admin_id, batch_id, theme_id, rarity, n, params)
      values (auth.uid(), batch, p_theme, rar, 1, jsonb_build_object('forced', true, 'part_id', pid));
  end loop;
  return jsonb_build_object('batch_id', batch, 'items', items);
end $$;

-- テスト抽選・強制排出の記録だけを削除（ユーザーの実データには触れない）
create function admin_reset_test_data() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  delete from test_draw_history; get diagnostics n = row_count; return n;
end $$;

-- 指定ユーザーのガチャ関連データを初期状態へ（コイン0・無料10連・天井0・所持/履歴/装備を初期化）。コイン減少は台帳に記録。
create function admin_reset_user(p_user uuid) returns int language plpgsql security definer set search_path = public as $$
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
  update profiles set coins = 0, free_tens = 10, pity_count = 0 where id = p_user;
  if c > 0 then insert into point_ledger (user_id, delta, reason, created_by) values (p_user, -c, 'admin:reset_user', auth.uid()); end if;
  return 1;
end $$;

revoke all on function admin_force_draw(text, text, rarity, int), admin_reset_test_data(), admin_reset_user(uuid) from public, anon;
grant execute on function admin_force_draw(text, text, rarity, int), admin_reset_test_data(), admin_reset_user(uuid) to authenticated;
