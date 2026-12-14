// 装備ロジック（純関数）。UI・DBに依存しない。
import type { Category, Item } from "../gacha/engine";
import { defaultPartAdjustment } from "./adjustment";

export const MAX_ACC = 6;
export interface Equipment { slots: Partial<Record<Category, string>>; acc: string[] } // acc: hair_acc+acc 合わせて最大6
export const DEFAULT_EQUIPMENT: Equipment = {
  slots: { eyes: "starter-eyes", mouth: "starter-mouth", front_hair: "starter-front", back_hair: "starter-back" }, acc: [],
};
const isAcc = (c: Category) => c === "acc" || c === "hair_acc";

export function normalizeEquipment(value: unknown): Equipment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { slots: {}, acc: [] };
  const raw = value as { slots?: unknown; acc?: unknown };
  const slots = raw.slots && typeof raw.slots === "object" && !Array.isArray(raw.slots)
    ? Object.fromEntries(Object.entries(raw.slots).filter(([, id]) => typeof id === "string")) as Equipment["slots"]
    : {};
  const acc = Array.isArray(raw.acc) ? raw.acc.filter((id): id is string => typeof id === "string").slice(0, MAX_ACC) : [];
  return { slots, acc };
}

/** 管理者が設定した初期装備。削除済み・スターター以外・カテゴリ違いの指定は除く。 */
export function resolveDefaultEquipment(value: unknown, starterItems: Item[]): Equipment {
  const byId = new Map(starterItems.map((item) => [item.id, item]));
  const slots = Object.entries(normalizeEquipment(value).slots)
    .filter(([category, id]) => byId.get(id as string)?.category === category);
  return { slots: Object.fromEntries(slots), acc: [] };
}

export const BASE_BODY_LAYER = 20;
export const DEFAULT_LAYER_ORDER: Record<Category, number> = {
  back_hair: 10,
  cheek: 30,
  mouth: 40,
  eyes: 50,
  front_hair: 60,
  onepiece: 70,
  top: 80,
  bottom: 90,
  shoes: 65,
  hair_acc: 105,
  acc: 110,
};

export function defaultLayerOrder(category: Category): number {
  return DEFAULT_LAYER_ORDER[category];
}

export function toggleItem(eq: Equipment, item: Item): { eq: Equipment; error?: string } {
  if (isAcc(item.category)) {
    if (eq.acc.includes(item.id)) return { eq: { ...eq, acc: eq.acc.filter((x) => x !== item.id) } };
    if (eq.acc.length >= MAX_ACC) return { eq, error: `アクセサリーは最大${MAX_ACC}個までです` };
    return { eq: { ...eq, acc: [...eq.acc, item.id] } };
  }
  const slots = { ...eq.slots };
  if (slots[item.category] === item.id) delete slots[item.category]; else {
    slots[item.category] = item.id;
    // ワンピースとトップス・ボトムスは同時に着られない：あとから着た方を残し、もう一方を外す
    if (item.category === "onepiece") { delete slots.top; delete slots.bottom; }
    if (item.category === "top" || item.category === "bottom") delete slots.onepiece;
  }
  return { eq: { ...eq, slots } };
}
/** ガチャ画面の試着も、通常の着せ替えと同じルール。 */
export const tryOn = toggleItem;
export function isEquipped(eq: Equipment, id: string) { return eq.acc.includes(id) || Object.values(eq.slots).includes(id); }
export function equippedIds(eq: Equipment): string[] { return [...Object.values(eq.slots).filter(Boolean) as string[], ...eq.acc]; }

/** 下から上へのレイヤー順。ワンピース装備中はトップス・ボトムスを非表示。ボディは後ろ髪の直上。 */
export function layerUrls(eq: Equipment, get: (id: string) => Item | undefined): string[] {
  const s = eq.slots, hide = !!s.onepiece;
  const url = (id?: string) => (id ? get(id)?.imageUrl : undefined);
  const entries: { order: number; tie: number; url: string; acc?: number }[] = [
    { order: BASE_BODY_LAYER, tie: -1, url: "/avatar/base_body.png" },
  ];
  const ids = [...Object.values(s).filter(Boolean) as string[], ...eq.acc];
  for (let tie = 0; tie < ids.length; tie++) {
    const id = ids[tie];
    const item = get(id);
    if (!item?.imageUrl) continue;
    if (hide && (item.category === "top" || item.category === "bottom")) continue;
    entries.push({
      order: item.layerOrder ?? defaultLayerOrder(item.category),
      tie,
      url: item.imageUrl,
      acc: eq.acc.indexOf(id) >= 0 ? eq.acc.indexOf(id) : undefined,
    });
  }
  entries.sort((a, b) => a.order - b.order || a.tie - b.tie);
  // アクセサリーどうしは「着けた順」：最初に着けたものが奥、最後に着けたものが手前。
  // アクセサリーが占める重ね位置はそのままに、着けた順に割り当て直す。
  const accSlots = entries.map((e, i) => (e.acc !== undefined ? i : -1)).filter((i) => i >= 0);
  const byWear = accSlots.map((i) => entries[i]).sort((a, b) => a.acc! - b.acc!);
  accSlots.forEach((slot, k) => { entries[slot] = byWear[k]; });
  return entries.map((entry) => entry.url);
}

export function layerAdjustments(eq: Equipment, get: (id: string) => Item | undefined): Record<string, Item["adjustment"]> {
  const ids = [...Object.values(eq.slots).filter(Boolean) as string[], ...eq.acc];
  return Object.fromEntries(ids.flatMap((id) => {
    const item = get(id);
    return item?.imageUrl ? [[item.imageUrl, item.adjustment ?? defaultPartAdjustment(item.category, item.name)]] : [];
  }));
}
