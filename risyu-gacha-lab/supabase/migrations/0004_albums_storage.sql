-- アルバム画像用の非公開バケット。パス先頭のフォルダ名=本人のuser_idの場合のみ読み書き可（本人だけが閲覧可能）
insert into storage.buckets (id, name, public) values ('albums', 'albums', false) on conflict do nothing;
create policy albums_obj_read   on storage.objects for select using (bucket_id = 'albums' and (storage.foldername(name))[1] = auth.uid()::text);
create policy albums_obj_insert on storage.objects for insert with check (bucket_id = 'albums' and (storage.foldername(name))[1] = auth.uid()::text);
create policy albums_obj_delete on storage.objects for delete using (bucket_id = 'albums' and (storage.foldername(name))[1] = auth.uid()::text);
