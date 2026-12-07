-- 戻り値を変更するため、既存関数を削除してから作り直します。
drop function if exists admin_reset_test_parts();
drop function if exists admin_delete_part(text);

-- 指定パーツを削除し、全ユーザーから没収する管理者専用処理。
create function admin_delete_part(p_part text) returns jsonb language plpgsql security definer set search_path = public as $$
declare image text; n int; r record; new_slots jsonb; new_acc jsonb;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select image_path into image from gacha_parts where id = p_part;
  if not found then return jsonb_build_object('deleted', 0, 'image_path', null); end if;

  delete from user_items where part_id = p_part;
  delete from draw_history where part_id = p_part;
  delete from draw_requests where result::text like '%' || p_part || '%';

  for r in
    select user_id, equipment
    from avatar_equipment
    where equipment::text like '%' || p_part || '%'
  loop
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    into new_slots
    from jsonb_each(r.equipment->'slots')
    where value <> to_jsonb(p_part);

    select coalesce(jsonb_agg(value), '[]'::jsonb)
    into new_acc
    from jsonb_array_elements(
      case when jsonb_typeof(r.equipment->'acc') = 'array' then r.equipment->'acc' else '[]'::jsonb end
    ) value
    where value <> to_jsonb(p_part);

    update avatar_equipment
    set equipment = r.equipment #- '{slots,acc}' || jsonb_build_object('slots', new_slots, 'acc', new_acc)
    where user_id = r.user_id;
  end loop;

  for r in
    select id, equipment
    from avatar_outfits
    where equipment::text like '%' || p_part || '%'
  loop
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
    into new_slots
    from jsonb_each(r.equipment->'slots')
    where value <> to_jsonb(p_part);

    select coalesce(jsonb_agg(value), '[]'::jsonb)
    into new_acc
    from jsonb_array_elements(
      case when jsonb_typeof(r.equipment->'acc') = 'array' then r.equipment->'acc' else '[]'::jsonb end
    ) value
    where value <> to_jsonb(p_part);

    update avatar_outfits
    set equipment = r.equipment #- '{slots,acc}' || jsonb_build_object('slots', new_slots, 'acc', new_acc)
    where id = r.id;
  end loop;

  delete from gacha_parts where id = p_part;
  get diagnostics n = row_count;
  return jsonb_build_object('deleted', n, 'image_path', image);
end $$;

-- テスト作成されたパーツを一括削除し、全ユーザーから没収する。
create function admin_reset_test_parts() returns int language plpgsql security definer set search_path = public as $$
declare r record; total int := 0; result jsonb;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  for r in
    select id from gacha_parts
    where image_path like 'items/%'
       or id ~ '^[^-]+-[0-9a-f]{8}$'
  loop
    select admin_delete_part(r.id) into result;
    total := total + coalesce((result->>'deleted')::int, 0);
  end loop;
  return total;
end $$;

revoke all on function admin_delete_part(text), admin_reset_test_parts() from public, anon;
grant execute on function admin_delete_part(text), admin_reset_test_parts() to authenticated;
