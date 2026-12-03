-- Per-part render order. Smaller numbers draw farther back.
-- Set every existing part to the category default, not only parts at the old value 0.
-- The shared base body is fixed at layer 20 in application code.
update gacha_parts
set layer_order = case category
  when 'back_hair' then 10
  when 'cheek' then 30
  when 'mouth' then 40
  when 'eyes' then 50
  when 'front_hair' then 60
  when 'onepiece' then 70
  when 'top' then 80
  when 'bottom' then 90
  when 'shoes' then 100
  when 'hair_acc' then 105
  when 'acc' then 110
  else 0
end;
