-- コーデの並べ替え用の列。既存のコーデは作成順で番号を振る。
alter table avatar_outfits add column if not exists sort_order int not null default 0;

update avatar_outfits o
set sort_order = r.n
from (
  select id, row_number() over (partition by user_id order by created_at, id) as n
  from avatar_outfits
) r
where o.id = r.id and o.sort_order = 0;
