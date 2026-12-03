-- Per-part alignment metadata. The source PNG and shared base body remain unchanged.
alter table gacha_parts
  add column adjustment jsonb not null
  default '{"scaleX":1,"scaleY":1,"offsetX":0,"offsetY":0,"anchorX":32,"anchorY":48}'::jsonb;

update gacha_parts
set adjustment = adjustment || jsonb_build_object(
  'anchorX', 32,
  'anchorY', case
    when category in ('back_hair', 'front_hair') then 8
    when category in ('top', 'onepiece') then 30
    when category = 'bottom' then 52
    when category = 'shoes' then 90
    when category = 'hair_acc' then 14
    when category = 'eyes' then 38
    when category = 'mouth' then 48
    when category = 'cheek' then 42
    when category = 'acc' and name ilike '%ネックレス%' then 30
    else 40
  end
);
