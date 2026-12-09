// アイテムの並び順と、テーマ内の内訳（純関数）。
import { RARITIES, RARITY_ORDER, type Category, type Rarity } from "./gacha/engine";

/** レアリティの高い順。同じレアリティは元の順番を保つ。 */
export function sortByRarity<T extends { rarity: Rarity }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
}

export interface Share<K> { key: K; count: number; percent: number }

function shares<K>(keys: readonly K[], values: K[]): Share<K>[] {
  return keys.map((key) => {
    const count = values.filter((value) => value === key).length;
    return { key, count, percent: values.length ? (count / values.length) * 100 : 0 };
  });
}

export function composition(parts: readonly { rarity: Rarity; category: Category }[], categories: readonly Category[]) {
  return {
    total: parts.length,
    rarity: shares([...RARITIES].reverse(), parts.map((p) => p.rarity)),
    category: shares(categories, parts.map((p) => p.category)).filter((s) => s.count > 0),
  };
}
