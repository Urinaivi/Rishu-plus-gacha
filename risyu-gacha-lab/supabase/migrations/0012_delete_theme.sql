-- シリーズ（テーマ）と全アイテムを、所持者から没収して削除する管理者専用処理。
create or replace function admin_delete_theme(p_theme text) returns jsonb language plpgsql security definer set search_path = public as $$
declare theme_image text; part record; part_result jsonb; deleted_parts int := 0; deleted_history int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;

  select image_url into theme_image from gacha_themes where id = p_theme;
  if not found then return jsonb_build_object('deleted', 0, 'theme_image', null, 'part_images', '[]'::jsonb); end if;

  delete from draw_history where theme_id = p_theme;
  get diagnostics deleted_history = row_count;
  delete from draw_requests where result::text like '%' || p_theme || '%';

  for part in select id from gacha_parts where theme_id = p_theme loop
    select admin_delete_part(part.id) into part_result;
    deleted_parts := deleted_parts + coalesce((part_result->>'deleted')::int, 0);
  end loop;

  delete from test_draw_history where theme_id = p_theme;
  delete from gacha_themes where id = p_theme;

  return jsonb_build_object(
    'deleted', 1,
    'deleted_parts', deleted_parts,
    'deleted_history', deleted_history,
    'theme_image', theme_image
  );
end $$;

revoke all on function admin_delete_theme(text) from public, anon;
grant execute on function admin_delete_theme(text) to authenticated;
