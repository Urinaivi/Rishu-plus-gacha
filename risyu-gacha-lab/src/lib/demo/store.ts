// デモモード：ブラウザのlocalStorageに保存。端末間では共有されない（Supabase接続後に本番化）。
import { drawMany, DEFAULT_RATES, PRICE_SINGLE, PRICE_TEN, secureRng, type Guarantee, type Rarity } from "../gacha/engine";
import { ITEMS } from "../gacha/demoData";
import { DEFAULT_EQUIPMENT, normalizeEquipment, type Equipment } from "../avatar/equipment";

export interface HistoryEntry { id: string; at: string; themeId: string; itemId: string; rarity: Rarity; free: boolean; guarantee: Guarantee }
export interface PullResult { itemId: string; rarity: Rarity; isNew: boolean; guarantee: Guarantee }
export interface DrawResult { requestId: string; themeId: string; count: 1 | 10; free: boolean; at: string; pulls: PullResult[] }
export interface GameState {
  nickname: string; coins: number; freeTens: number; pity: number;
  owned: Record<string, number>; equipment: Equipment; outfits: { id: string; name: string; equipment: Equipment }[]; history: HistoryEntry[]; processed: Record<string, DrawResult>;
}
const KEY = "risyu-gacha-lab:demo:v1";

export function initialState(nickname = "あなた"): GameState {
  // 初回特典：無料10連×10回(=100回分)。state生成時に一度だけ付与。
  return { nickname, coins: 1000, freeTens: 10, pity: 0, owned: { "starter-eyes": 1, "starter-mouth": 1, "starter-front": 1, "starter-back": 1 }, equipment: DEFAULT_EQUIPMENT, outfits: [], history: [], processed: {} };
}
export function loadState(): GameState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      const value = saved as Partial<GameState>;
      const defaults = initialState();
      return {
        ...defaults,
        ...value,
        owned: value.owned && typeof value.owned === "object" && !Array.isArray(value.owned) ? value.owned : defaults.owned,
        equipment: value.equipment === undefined ? defaults.equipment : normalizeEquipment(value.equipment),
      };
    }
  } catch {}
  return initialState();
}
export function saveState(s: GameState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
export function resetDemo(): GameState { const s = initialState(); saveState(s); return s; }

export type DrawError = "insufficient_coins" | "no_free_ticket" | "no_items";
/** 冪等：同じrequestIdは再実行せず保存済み結果を返す（二重消費・二重抽選の防止） */
export function executeDraw(
  state: GameState, a: { requestId: string; themeId: string; count: 1 | 10; useFree: boolean },
  rng = secureRng,
): { state: GameState; result?: DrawResult; error?: DrawError; replay?: boolean } {
  const done = state.processed[a.requestId];
  if (done) return { state, result: done, replay: true };
  const pool = ITEMS.filter((i) => i.themeId === a.themeId);
  if (!pool.length) return { state, error: "no_items" };
  let { coins, freeTens } = state;
  if (a.useFree) {
    if (a.count !== 10 || freeTens < 1) return { state, error: "no_free_ticket" };
    freeTens -= 1;
  } else {
    const cost = a.count === 10 ? PRICE_TEN : PRICE_SINGLE;
    if (coins < cost) return { state, error: "insufficient_coins" };
    coins -= cost;
  }
  const { pulls, pityCount } = drawMany(pool, DEFAULT_RATES, rng, a.count, state.pity);
  const owned = { ...state.owned };
  const at = new Date().toISOString();
  const results: PullResult[] = pulls.map((p) => {
    const isNew = !owned[p.item.id];
    owned[p.item.id] = (owned[p.item.id] ?? 0) + 1;
    return { itemId: p.item.id, rarity: p.item.rarity, isNew, guarantee: p.guarantee };
  });
  const entries: HistoryEntry[] = results.map((r, i) => ({
    id: `${a.requestId}-${i}`, at, themeId: a.themeId, itemId: r.itemId, rarity: r.rarity, free: a.useFree, guarantee: r.guarantee,
  }));
  const result: DrawResult = { requestId: a.requestId, themeId: a.themeId, count: a.count, free: a.useFree, at, pulls: results };
  const processed = { ...state.processed, [a.requestId]: result };
  const keys = Object.keys(processed); // 保存肥大化防止：直近50リクエストのみ保持
  if (keys.length > 50) delete processed[keys[0]];
  return {
    result,
    state: { ...state, coins, freeTens, pity: pityCount, owned, processed, history: [...entries.reverse(), ...state.history].slice(0, 100) },
  };
}
