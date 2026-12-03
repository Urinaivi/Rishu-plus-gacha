grant select on public.gacha_themes, public.gacha_parts to anon, authenticated;

grant select on
  public.profiles,
  public.gacha_rates,
  public.point_ledger,
  public.draw_requests,
  public.draw_history,
  public.user_items,
  public.avatar_equipment,
  public.avatar_outfits,
  public.albums,
  public.test_draw_history
to authenticated;

grant insert, update, delete on
  public.gacha_themes,
  public.gacha_parts,
  public.gacha_rates,
  public.avatar_equipment,
  public.avatar_outfits,
  public.albums
to authenticated;
