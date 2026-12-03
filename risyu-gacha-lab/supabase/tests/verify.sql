-- ============================================================================
-- Risyu+ Gacha Lab 自動検証（SQL Editorに全文を貼って実行）
-- 既存の2アカウント(+管理者)を使って、ガチャ・天井・冪等性・RLS・管理者権限を検証します。
-- 最後に必ず例外を発生させて全変更をロールバックするので、実データは変わりません。
-- 結果は「エラー」欄にレポートとして表示されます（PASS / FAIL の一覧）。
-- 前提：0001〜0005 実行済み、アカウント2つ以上作成済み（うち1つ以上は role='user' の一般アカウント）。
-- 管理者が2アカウントのうちの1つでも問題ありません（管理者テストはその管理者で実行）。
-- ============================================================================
do $$
declare
  a uuid; b uuid; adm uuid; rep text := ''; v1 int; v2 int; v3 int; e text; rid uuid; r1 jsonb; r2 jsonb;
  i int; rc int; h0 int; h1 int; c0 bigint; c1 bigint; p0 bigint; p1 bigint; fails int;
begin
  select id into a from profiles where role = 'user' order by created_at limit 1;
  if a is null then select id into a from profiles order by created_at limit 1; end if;
  select id into b from profiles where id <> a order by created_at limit 1;
  select id into adm from profiles where role = 'admin' order by created_at limit 1;
  if a is null or b is null then raise exception 'アカウントを2つ以上作成してから実行してください'; end if;
  rep := format(E'\nA=%s\nB=%s\n管理者=%s\n', a, b, coalesce(adm::text, 'なし（管理者テストはSKIP）'));

  -- 準備：2人の状態を初期化（ロールバックされる）
  delete from draw_requests where user_id in (a, b);
  delete from draw_history where user_id in (a, b);
  delete from user_items where user_id in (a, b) and part_id in (select id from gacha_parts where theme_id <> 'starter');
  update profiles set coins = 5000, free_tens = 10, pity_count = 0 where id in (a, b);

  -- ===== [ガチャ] 無料10連×10回（A）=====
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for i in 1..10 loop perform draw_gacha(gen_random_uuid(), 'fantasy', 10, true); end loop;
  e := null; begin perform draw_gacha(gen_random_uuid(), 'fantasy', 10, true); exception when others then e := sqlerrm; end;
  execute 'reset role';
  select coins, free_tens, pity_count into v1, v2, v3 from profiles where id = a;
  rep := rep || format(E'\n%s  無料10連を10回に分けて利用でき、コインは減らない  coins=%s free_tens=%s', case when v1 = 5000 and v2 = 0 then 'PASS' else 'FAIL' end, v1, v2);
  rep := rep || format(E'\n%s  無料枠が尽きたら引けない  err=%s', case when e like '%no_free_ticket%' then 'PASS' else 'FAIL' end, e);
  select count(*) into v1 from draw_history where user_id = a and is_free;
  rep := rep || format(E'\n%s  無料100回分が履歴に「無料」として記録  n=%s', case when v1 = 100 then 'PASS' else 'FAIL' end, v1);
  select count(*) into v1 from draw_history where user_id = a and guarantee = 'pity' and rarity = 'SSR' and ssr_kind = 'pity';
  rep := rep || format(E'\n%s  無料分も天井に含まれ、100回目にSSR確定（1回だけ）  pity_rows=%s', case when v1 = 1 then 'PASS' else 'FAIL' end, v1);
  rep := rep || format(E'\n%s  確定SSRでカウントがリセット(0)  pity_count=%s', case when v3 = 0 then 'PASS' else 'FAIL' end, v3);
  select count(*) into v1 from (select rarity, row_number() over (order by id) rn from draw_history where user_id = a) t where rn % 10 = 0 and rarity = 'N';
  rep := rep || format(E'\n%s  10連の最後の1枠がR以上（Nが0件）  N_in_last_slot=%s', case when v1 = 0 then 'PASS' else 'FAIL' end, v1);
  select coalesce(sum(count), 0) into v1 from user_items where user_id = a and part_id in (select id from gacha_parts where theme_id <> 'starter');
  rep := rep || format(E'\n%s  所持数の合計=引いた回数（100）  sum=%s', case when v1 = 100 then 'PASS' else 'FAIL' end, v1);

  -- ===== [ガチャ] 価格・ポイント不足（A）=====
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform draw_gacha(gen_random_uuid(), 'fantasy', 1, false);
  execute 'reset role'; select coins into v1 from profiles where id = a;
  rep := rep || format(E'\n%s  1回=100pt  coins=%s(期待4900)', case when v1 = 4900 then 'PASS' else 'FAIL' end, v1);
  execute 'set local role authenticated';
  perform draw_gacha(gen_random_uuid(), 'winter', 10, false);
  execute 'reset role'; select coins into v1 from profiles where id = a;
  rep := rep || format(E'\n%s  10連=900pt（イベント）  coins=%s(期待4000)', case when v1 = 4000 then 'PASS' else 'FAIL' end, v1);
  update profiles set coins = 50 where id = a;
  execute 'set local role authenticated';
  e := null; begin perform draw_gacha(gen_random_uuid(), 'fantasy', 1, false); exception when others then e := sqlerrm; end;
  execute 'reset role'; select coins into v1 from profiles where id = a;
  rep := rep || format(E'\n%s  ポイント不足では引けず、残高も減らない  err=%s coins=%s', case when e like '%insufficient_coins%' and v1 = 50 then 'PASS' else 'FAIL' end, e, v1);
  select pity_count into v1 from profiles where id = a;
  rep := rep || format(E'\n%s  イベント・常設をまたいで天井カウント共通（11回分）  pity=%s', case when v1 = 11 then 'PASS' else 'FAIL' end, v1);

  -- ===== [二重送信] 同じrequest_idの再送（B）=====
  rid := gen_random_uuid();
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r1 := draw_gacha(rid, 'fantasy', 10, false); r2 := draw_gacha(rid, 'fantasy', 10, false);
  execute 'reset role'; select coins into v1 from profiles where id = b; select count(*) into v2 from draw_history where user_id = b;
  rep := rep || format(E'\n%s  二重送信で二重消費・二重抽選されない  coins=%s(期待4100) history=%s(期待10) 同一結果=%s', case when v1 = 4100 and v2 = 10 and r1 = r2 then 'PASS' else 'FAIL' end, v1, v2, r1 = r2);

  -- ===== [天井] イベント/常設をまたいで100回（B）=====
  delete from draw_history where user_id = b; delete from draw_requests where user_id = b;
  delete from user_items where user_id = b and part_id in (select id from gacha_parts where theme_id <> 'starter');
  update profiles set coins = 20000, pity_count = 0 where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  for i in 1..10 loop perform draw_gacha(gen_random_uuid(), case when i % 2 = 0 then 'winter' else 'fantasy' end, 10, false); end loop;
  execute 'reset role';
  select count(*) into v1 from draw_history where user_id = b and guarantee = 'pity'; select pity_count into v2 from profiles where id = b; select count(distinct theme_id) into v3 from draw_history where user_id = b;
  rep := rep || format(E'\n%s  イベント+常設の通算100回目でSSR確定→リセット  pity_rows=%s pity=%s themes=%s', case when v1 = 1 and v2 = 0 and v3 = 2 then 'PASS' else 'FAIL' end, v1, v2, v3);
  select count(*) into v1 from user_items where user_id = b and count > 1 and part_id in (select id from gacha_parts where theme_id <> 'starter');
  rep := rep || format(E'\n%s  重複アイテムを所持数として管理  duplicates=%s', case when v1 > 0 then 'PASS' else 'FAIL' end, v1);

  -- ===== [天井] 通常SSRではリセットされない（通常枠をSSR100%にして確認）=====
  update gacha_rates set percent = case rarity when 'SSR' then 100 else 0 end where slot = 'normal';
  update profiles set pity_count = 50, coins = 20000 where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform draw_gacha(gen_random_uuid(), 'fantasy', 1, false);
  execute 'reset role';
  select pity_count into v1 from profiles where id = b;
  select count(*) into v2 from (select * from draw_history where user_id = b order by id desc limit 1) t where rarity = 'SSR' and ssr_kind = 'normal';
  rep := rep || format(E'\n%s  通常SSRでは天井カウントがリセットされない  pity=%s(期待51) normal_ssr=%s', case when v1 = 51 and v2 = 1 then 'PASS' else 'FAIL' end, v1, v2);
  update gacha_rates set percent = case rarity when 'N' then 60 when 'R' then 28 when 'SR' then 8.9 when 'SSR' then 3 else 0.1 end where slot = 'normal';

  -- ===== [入力検証] =====
  perform set_config('request.jwt.claims', json_build_object('sub', b::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  e := null; begin perform draw_gacha(gen_random_uuid(), 'fantasy', 5, false); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  不正な回数(5)は拒否  err=%s', case when e like '%invalid_count%' then 'PASS' else 'FAIL' end, e);
  e := null; begin perform draw_gacha(gen_random_uuid(), 'starter', 1, false); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  非公開テーマは引けない  err=%s', case when e like '%theme_unavailable%' then 'PASS' else 'FAIL' end, e);
  execute 'reset role';

  -- ===== [二人の利用] 分離とアクセス制御（Aの立場でBのデータに触る）=====
  select coins into c0 from profiles where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', a::text, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v1 from draw_history where user_id = b; select count(*) into v2 from user_items where user_id = b; select count(*) into v3 from profiles where id = b;
  rep := rep || format(E'\n%s  AはBの履歴・所持・プロフィールを読めない（管理者でない場合）  history=%s items=%s profile=%s', case when (v1 + v2 + v3 = 0) or (select role from profiles where id = a) = 'admin' then 'PASS' else 'FAIL' end, v1, v2, v3);
  e := null; begin update profiles set coins = 999999 where id in (a, b); get diagnostics rc = row_count; exception when others then e := sqlerrm; rc := 0; end;
  execute 'reset role'; select coins into c1 from profiles where id = b; select coins into v1 from profiles where id = a;
  rep := rep || format(E'\n%s  コインを直接書き換えられない  更新行数=%s A=%s B=%s→%s', case when rc = 0 and v1 <> 999999 and c1 = c0 then 'PASS' else 'FAIL' end, rc, v1, c0, c1);
  execute 'set local role authenticated';
  e := null; begin insert into user_items (user_id, part_id, count) values (a, 'fantasy-0', 99); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  所持アイテムを直接追加できない  err=%s', case when e is not null then 'PASS' else 'FAIL' end, e);
  e := null; begin insert into draw_history (user_id, theme_id, part_id, rarity, is_free) values (a, 'fantasy', 'fantasy-0', 'SSR', false); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  履歴を直接追加できない  err=%s', case when e is not null then 'PASS' else 'FAIL' end, e);
  e := null; begin update avatar_equipment set equipment = '{}' where user_id = b; get diagnostics rc = row_count; exception when others then e := sqlerrm; rc := 0; end;
  rep := rep || format(E'\n%s  Bの装備を編集できない  更新行数=%s', case when rc = 0 then 'PASS' else 'FAIL' end, rc);
  e := null; begin insert into avatar_outfits (user_id, name, equipment) values (b, 'いたずら', '{}'); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  Bのコーディネートを作成できない  err=%s', case when e is not null then 'PASS' else 'FAIL' end, e);
  e := null; begin update gacha_rates set percent = 100 where slot = 'normal' and rarity = 'N'; get diagnostics rc = row_count; exception when others then e := sqlerrm; rc := 0; end;
  rep := rep || format(E'\n%s  一般ユーザーは排出率を変更できない  更新行数=%s', case when rc = 0 then 'PASS' else 'FAIL' end, rc);
  e := null; begin perform admin_grant_coins(a, 100000, 'ずる'); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  一般ユーザーはコインを付与できない  err=%s', case when e like '%forbidden%' then 'PASS' else 'FAIL' end, e);
  e := null; begin perform admin_test_draw('fantasy', 10, null); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  一般ユーザーはテスト抽選を実行できない  err=%s', case when e like '%forbidden%' then 'PASS' else 'FAIL' end, e);
  e := null; begin perform admin_force_draw('fantasy', 'fantasy-10', null, 1); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  一般ユーザーは強制排出できない  err=%s', case when e like '%forbidden%' then 'PASS' else 'FAIL' end, e);
  e := null; begin perform admin_reset_user(b); exception when others then e := sqlerrm; end;
  rep := rep || format(E'\n%s  一般ユーザーは他人のデータを初期化できない  err=%s', case when e like '%forbidden%' then 'PASS' else 'FAIL' end, e);
  execute 'reset role';

  -- ===== 未ログイン(anon)は抽選を呼べない =====
  execute 'set local role anon';
  e := null; begin perform draw_gacha(gen_random_uuid(), 'fantasy', 1, false); exception when others then e := sqlerrm; end;
  execute 'reset role';
  rep := rep || format(E'\n%s  未ログインは抽選を呼べない  err=%s', case when e is not null then 'PASS' else 'FAIL' end, e);

  -- ===== [テスト管理] 管理者 =====
  if adm is null then
    rep := rep || E'\nSKIP  管理者テスト（role=adminのアカウントがありません）';
  else
    select (select count(*) from draw_history), (select coalesce(sum(coins), 0) from profiles), (select coalesce(sum(pity_count), 0) from profiles) into h0, c0, p0;
    perform set_config('request.jwt.claims', json_build_object('sub', adm::text, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    r1 := admin_test_draw('fantasy', 1000, null);
    execute 'reset role';
    select (select count(*) from draw_history), (select coalesce(sum(coins), 0) from profiles), (select coalesce(sum(pity_count), 0) from profiles) into h1, c1, p1;
    select coalesce(sum(n), 0) into v1 from test_draw_history where batch_id = (r1 ->> 'batch_id')::uuid;
    rep := rep || format(E'\n%s  テスト抽選が通常の履歴・コイン・天井に影響しない  履歴%s→%s コイン%s→%s 天井%s→%s', case when h0 = h1 and c0 = c1 and p0 = p1 then 'PASS' else 'FAIL' end, h0, h1, c0, c1, p0, p1);
    rep := rep || format(E'\n%s  テスト抽選の統計が集計され別テーブルに保存  total=%s 保存件数=%s counts=%s', case when (r1 ->> 'total')::int = 1000 and v1 = 1000 then 'PASS' else 'FAIL' end, r1 ->> 'total', v1, r1 -> 'counts');
    execute 'set local role authenticated';
    r2 := admin_test_draw('fantasy', 100, '{"N":0,"R":0,"SR":0,"SSR":100,"SECRET":0}'::jsonb);
    execute 'reset role';
    rep := rep || format(E'\n%s  確率の一時変更がテスト抽選にだけ適用（通常設定は不変）  counts=%s', case when coalesce((r2 -> 'counts' ->> 'N')::int, 0) = 0 and (select percent from gacha_rates where slot = 'normal' and rarity = 'N') = 60 then 'PASS' else 'FAIL' end, r2 -> 'counts');
    select coins into c0 from profiles where id = a;
    perform set_config('request.jwt.claims', json_build_object('sub', adm::text, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    perform admin_grant_coins(a, 100, 'verify');
    execute 'reset role';
    select coins into c1 from profiles where id = a; select count(*) into v1 from point_ledger where user_id = a and reason = 'admin:verify' and created_by = adm and delta = 100;
    rep := rep || format(E'\n%s  管理者はコインを付与でき、理由と実行者が記録される  coins %s→%s ledger=%s', case when c1 = c0 + 100 and v1 = 1 then 'PASS' else 'FAIL' end, c0, c1, v1);

    -- 強制排出（通常データに影響しない）／リセット
    select (select count(*) from draw_history), (select coalesce(sum(coins), 0) from profiles), (select coalesce(sum(pity_count), 0) from profiles) into h0, c0, p0;
    perform set_config('request.jwt.claims', json_build_object('sub', adm::text, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    r1 := admin_force_draw('fantasy', 'fantasy-10', null, 1);
    r2 := admin_force_draw('fantasy', null, 'SECRET', 3);
    execute 'reset role';
    select (select count(*) from draw_history), (select coalesce(sum(coins), 0) from profiles), (select coalesce(sum(pity_count), 0) from profiles) into h1, c1, p1;
    rep := rep || format(E'\n%s  指定アイテム・指定レアリティの強制排出（通常データ不変）  item=%s secret=%s', case when r1 -> 'items' -> 0 ->> 'item_id' = 'fantasy-10' and jsonb_array_length(r2 -> 'items') = 3 and r2 -> 'items' -> 0 ->> 'rarity' = 'SECRET' and h0 = h1 and c0 = c1 and p0 = p1 then 'PASS' else 'FAIL' end, r1 -> 'items' -> 0 ->> 'item_id', r2 -> 'items' -> 0 ->> 'rarity');
    perform set_config('request.jwt.claims', json_build_object('sub', adm::text, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    v1 := admin_reset_test_data();
    execute 'reset role';
    select count(*) into v2 from test_draw_history;
    rep := rep || format(E'\n%s  テスト記録のリセット  削除=%s 残り=%s', case when v1 > 0 and v2 = 0 then 'PASS' else 'FAIL' end, v1, v2);
    execute 'set local role authenticated';
    perform admin_reset_user(a);
    execute 'reset role';
    select coins, free_tens, pity_count into v1, v2, v3 from profiles where id = a; select count(*) into rc from draw_history where user_id = a;
    rep := rep || format(E'\n%s  ユーザーのガチャデータ初期化  coins=%s free=%s pity=%s history=%s', case when v1 = 0 and v2 = 10 and v3 = 0 and rc = 0 then 'PASS' else 'FAIL' end, v1, v2, v3, rc);
  end if;

  select (length(rep) - length(replace(rep, 'FAIL', ''))) / 4 into fails;
  raise exception E'\n===== 検証結果：FAIL %件 =====%\n\n（全変更はロールバック済み。実データは変更されていません）', fails, rep;
end $$;
