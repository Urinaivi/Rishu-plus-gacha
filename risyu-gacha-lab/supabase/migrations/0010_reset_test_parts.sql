-- 指定パーツを削除し、全ユーザーから没収する管理者専用処理。
create or replace function admin_delete_part(p_part text) returns int language plpgsql security definer set search_path = public, storage as $$
declare image text; n int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select image_path into image from gacha_parts where id = p_part;
  if not found then return 0; end if;

  delete from user_items where part_id = p_part;
  delete from draw_history where part_id = p_part;
  delete from draw_requests where result::text like '%' || p_part || '%';

  update avatar_equipment set equipment = jsonb_build_object(
    'slots', coalesce((select jsonb_object_agg(key, value)
      from jsonb_each(equipment->'slots') where value <> to_jsonb(p_part)), '{}'::jsonb),
    'acc', coalesce((select jsonb_agg(value)
      from jsonb_array_elements(case when jsonb_typeof(equipment->'acc') = 'array' then equipment->'acc' else '[]'::jsonb end) value
      where value <> to_jsonb(p_part)), '[]'::jsonb)
  );

  update avatar_outfits set equipment = jsonb_build_object(
    'slots', coalesce((select jsonb_object_agg(key, value)
      from jsonb_each(equipment->'slots') where value <> to_jsonb(p_part)), '{}'::jsonb),
    'acc', coalesce((select jsonb_agg(value)
      from jsonb_array_elements(case when jsonb_typeof(equipment->'acc') = 'array' then equipment->'acc' else '[]'::jsonb end) value
      where value <> to_jsonb(p_part)), '[]'::jsonb)
  );

  if image is not null then
    delete from storage.objects where bucket_id = 'parts' and name = image;
  end if;
  delete from gacha_parts where id = p_part;
  get diagnostics n = row_count;
  return n;
end $$;

-- テスト作成されたパーツを一括削除し、全ユーザーから没収する。
create or replace function admin_reset_test_parts() returns int language plpgsql security definer set search_path = public as $$
declare r record; total int := 0; n int;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  for r in
    select id from gacha_parts
    where image_path like 'items/%'
       or id ~ '^[^-]+-[0-9a-f]{8}$'
  loop
    select admin_delete_part(r.id) into n;
    total := total + n;
  end loop;
  return total;
end $$;

revoke all on function admin_delete_part(text), admin_reset_test_parts() from public, anon;
grant execute on function admin_delete_part(text), admin_reset_test_parts() to authenticated;
