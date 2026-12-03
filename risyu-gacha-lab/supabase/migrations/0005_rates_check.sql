-- 排出率の合計が100%でない状態をDB側でも保存不可にする（コミット時に検証。UIの検証を迂回されても守る）
create function check_rates_sum() returns trigger language plpgsql as $$
begin
  if exists (select 1 from (select slot, sum(percent) s from gacha_rates group by slot) t where abs(s - 100) > 0.0001) then
    raise exception 'rates_must_sum_to_100';
  end if;
  return null;
end $$;
create constraint trigger gacha_rates_sum after insert or update or delete on gacha_rates
  deferrable initially deferred for each row execute function check_rates_sum();
