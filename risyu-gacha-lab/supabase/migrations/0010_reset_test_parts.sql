-- テスト作成されたランダムIDパーツだけを削除する管理者専用処理。
create function admin_reset_test_parts() returns int language plpgsql security definer set search_path = public, storage as $$
declare n int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;

  create temp table test_part_ids (id text primary key) on commit drop;
  insert into test_part_ids
  select id from gacha_parts
  where id ~ '^[^-]+-[0-9a-f]{8}$'
     or image_path like 'items/%';

  delete from storage.objects
  where bucket_id = 'parts'
    and name ~ '^items/.+-[0-9a-f]{8}-[0-9]+\.png$';

  delete from user_items where part_id in (select id from test_part_ids);
  delete from draw_history where part_id in (select id from test_part_ids);
  delete from gacha_parts where id in (select id from test_part_ids);

  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function admin_reset_test_parts() from public, anon;
grant execute on function admin_reset_test_parts() to authenticated;
