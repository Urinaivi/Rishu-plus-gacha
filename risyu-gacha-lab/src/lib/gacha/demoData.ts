import type { Category, Item, Rarity } from "./engine";

export interface Theme { id: string; name: string; kind: "event" | "permanent"; description: string; startsAt: string; endsAt: string | null; emoji: string; color: string; published?: boolean; imageUrl?: string; imagePath?: string }

export const THEMES: Theme[] = [
  { id: "strawberry", name: "いちごスイーツ", kind: "event", description: "ふわふわ甘いいちごのコーデ", startsAt: "2026-11-20T00:00:00+09:00", endsAt: "2026-12-31T23:59:59+09:00", emoji: "🍓", color: "#FFD0DE" },
  { id: "winter", name: "冬のふわふわ", kind: "event", description: "あったかもこもこ冬支度", startsAt: "2026-12-01T00:00:00+09:00", endsAt: "2027-01-31T23:59:59+09:00", emoji: "☃️", color: "#D6E6FF" },
  { id: "fantasy", name: "ファンタジー", kind: "permanent", description: "魔法とお姫様の物語", startsAt: "2026-01-01T00:00:00+09:00", endsAt: null, emoji: "🔮", color: "#E3D6FF" },
  { id: "classical", name: "クラシカル", kind: "permanent", description: "上品でレトロなお出かけ服", startsAt: "2026-01-01T00:00:00+09:00", endsAt: null, emoji: "🎀", color: "#FFE9C9" },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  back_hair: "後ろ髪", front_hair: "前髪", eyes: "目", mouth: "口", cheek: "頬", top: "トップス",
  bottom: "ボトムス", onepiece: "ワンピース", shoes: "シューズ", hair_acc: "ヘアアクセ", acc: "アクセ",
};
export const RARITY_LABEL: Record<Rarity, string> = { N: "N", R: "R", SR: "SR", SSR: "SSR", SECRET: "SECRET" };

// 仮素材：カテゴリ×レアリティで自動生成。正式素材はimageUrlを設定するだけで差し替わる。
const SPEC: [Category, string, Rarity][] = [
  ["front_hair", "ぱっつん前髪", "N"], ["back_hair", "ロングヘア", "N"], ["eyes", "きらきらの目", "R"],
  ["cheek", "ほんのりチーク", "N"], ["top", "ふんわりブラウス", "R"], ["bottom", "プリーツスカート", "R"],
  ["shoes", "リボンシューズ", "N"], ["hair_acc", "リボンカチューシャ", "R"], ["acc", "ハートのネックレス", "SR"],
  ["onepiece", "ドレス", "SR"], ["hair_acc", "ティアラ", "SSR"], ["onepiece", "ロイヤルドレス", "SSR"],
  ["acc", "星のステッキ", "SSR"], ["mouth", "にっこりお口", "N"], ["top", "もこもこニット", "N"],
  ["bottom", "ミニスカート", "N"], ["shoes", "ブーツ", "R"], ["acc", "ミニバッグ", "R"],
  ["back_hair", "ツインテール", "SR"], ["acc", "天使の羽", "SECRET"],
];
export const ITEMS: Item[] = THEMES.flatMap((t) =>
  SPEC.map(([category, base, rarity], i) => ({ id: `${t.id}-${i}`, themeId: t.id, name: base, category, rarity, imageUrl: `/parts/${t.id}-${i}.png` })),
);
export const itemById = new Map(ITEMS.map((i) => [i.id, i]));

// 最初から所持・装備済みのスターターパーツ（ガチャ対象外・図鑑対象外）
export const STARTER_ITEMS: Item[] = [
  { id: "starter-eyes", themeId: "starter", name: "基本の目", category: "eyes", rarity: "N", imageUrl: "/parts/starter-eyes.png" },
  { id: "starter-mouth", themeId: "starter", name: "基本の口", category: "mouth", rarity: "N", imageUrl: "/parts/starter-mouth.png" },
  { id: "starter-front", themeId: "starter", name: "基本の前髪", category: "front_hair", rarity: "N", imageUrl: "/parts/starter-front.png" },
  { id: "starter-back", themeId: "starter", name: "基本の後ろ髪", category: "back_hair", rarity: "N", imageUrl: "/parts/starter-back.png" },
];
export const allItemById = new Map([...ITEMS, ...STARTER_ITEMS].map((i) => [i.id, i]));
