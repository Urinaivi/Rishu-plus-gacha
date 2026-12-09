import { DEFAULT_EQUIPMENT, normalizeEquipment } from "../avatar/equipment";
import type { Guarantee, Rarity } from "../gacha/engine";
import type { DrawResult, GameState, HistoryEntry } from "../demo/store";
import { sb } from "./client";

export async function loadRemote(uid: string): Promise<GameState> {
  const c = sb();
  const [p, items, hist, eq, outfits] = await Promise.all([
    c.from("profiles").select("nickname,coins,pity_count").eq("id", uid).single(),
    c.from("user_items").select("part_id,count").eq("user_id", uid),
    c.from("draw_history").select("id,theme_id,part_id,rarity,is_free,guarantee,created_at").eq("user_id", uid).order("id", { ascending: false }).limit(100),
    c.from("avatar_equipment").select("equipment").eq("user_id", uid).maybeSingle(),
    c.from("avatar_outfits").select("id,name,equipment").eq("user_id", uid).order("created_at"),
  ]);
  if (p.error) throw p.error;
  const owned: Record<string, number> = {};
  for (const r of items.data ?? []) owned[r.part_id] = r.count;
  const history: HistoryEntry[] = (hist.data ?? []).map((h) => ({ id: String(h.id), at: h.created_at, themeId: h.theme_id, itemId: h.part_id, rarity: h.rarity as Rarity, free: h.is_free, guarantee: h.guarantee as Guarantee }));
  return {
    nickname: p.data.nickname, coins: p.data.coins, pity: p.data.pity_count, owned, history, processed: {},
    equipment: normalizeEquipment(eq.data?.equipment ?? { slots: {}, acc: [] }),
    outfits: (outfits.data ?? []) as GameState["outfits"],
  };
}

export async function loadPartnerEquipment(uid: string) {
  const { data, error } = await sb().from("avatar_equipment")
    .select("equipment")
    .neq("user_id", uid)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return normalizeEquipment(data?.equipment ?? DEFAULT_EQUIPMENT);
}

export async function drawRemote(a: { requestId: string; themeId: string; count: 1 | 10 }): Promise<{ result?: DrawResult; error?: string }> {
  const { data, error } = await sb().rpc("draw_gacha", { p_request_id: a.requestId, p_theme: a.themeId, p_count: a.count });
  if (error) {
    const code = ["insufficient_coins", "theme_unavailable", "no_items"].find((c) => error.message.includes(c));
    return { error: code ?? "network" };
  }
  const d = data as { theme_id: string; count: 1 | 10; free: boolean; at: string; pulls: { item_id: string; rarity: Rarity; is_new: boolean; guarantee: Guarantee; points?: number }[] };
  return { result: { requestId: a.requestId, themeId: d.theme_id, count: d.count, free: d.free, at: d.at, pulls: d.pulls.map((x) => ({ itemId: x.item_id, rarity: x.rarity, isNew: x.is_new, guarantee: x.guarantee, points: x.points })) } };
}
