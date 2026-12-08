-- Authenticated users can read avatar equipment only, so the two users can display each other's avatar.
create policy avatar_equipment_partner_read on avatar_equipment
  for select to authenticated
  using (auth.uid() is not null);

-- Enable live equipment updates when Realtime is available in this Supabase project.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'avatar_equipment'
    ) then
    execute 'alter publication supabase_realtime add table public.avatar_equipment';
  end if;
end $$;
