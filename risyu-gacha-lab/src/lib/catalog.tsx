"use client";
// カタログ（テーマ・アイテム）。Supabase接続時はDB、デモ時は静的データ。
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ITEMS as DEMO_ITEMS, STARTER_ITEMS as DEMO_STARTER, THEMES as DEMO_THEMES, type Theme } from "./gacha/demoData";
import type { Category, Item, Rarity } from "./gacha/engine";
import { sortByRarity } from "./composition";
import { normalizePartAdjustment } from "./avatar/adjustment";
import { DEFAULT_EQUIPMENT, resolveDefaultEquipment, type Equipment } from "./avatar/equipment";
import { sb, supabaseConfigured } from "./supabase/client";

export interface RawPart { id: string; theme_id: string; name: string; description: string | null; category: Category; rarity: Rarity; image_path: string | null; in_pool: boolean; sort_order: number; adjustment: Item["adjustment"]; layer_order: number }
interface Catalog {
  themes: Theme[]; items: Item[]; starterItems: Item[]; rawParts: RawPart[];
  itemById: Map<string, Item>; allItemById: Map<string, Item>;
  defaultEquipment: Equipment; defaultsReady: boolean; // defaultsReady: 0016適用済み
  loading: boolean; error: string; reload: () => Promise<void>; isActive: (t: Theme) => boolean;
}
const COLORS = ["#FFD0DE", "#D6E6FF", "#E3D6FF", "#FFE9C9", "#CDEFE3", "#FFE9A8"];
const KNOWN = new Map(DEMO_THEMES.map((t) => [t.id, t]));

export function imageUrlOf(path: string | null): string | undefined {
  if (!path) return undefined;
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return sb().storage.from("parts").getPublicUrl(path).data.publicUrl;
}
export const isActive = (t: Theme) => t.published !== false && new Date(t.startsAt) <= new Date() && (!t.endsAt || new Date(t.endsAt) > new Date());

const Ctx = createContext<Catalog | null>(null);
export const useCatalog = () => { const c = useContext(Ctx); if (!c) throw new Error("CatalogProvider missing"); return c; };

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const [themes, setThemes] = useState<Theme[]>(supabaseConfigured ? [] : DEMO_THEMES);
  const [parts, setParts] = useState<RawPart[]>([]);
  const [savedDefaults, setSavedDefaults] = useState<unknown>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      const [t, p, d] = await Promise.all([
        sb().from("gacha_themes").select("*").order("sort_order"),
        sb().from("gacha_parts").select("id,theme_id,name,description,category,rarity,image_path,in_pool,sort_order,adjustment,layer_order").order("sort_order").range(0, 4999),
        sb().from("avatar_defaults").select("equipment").maybeSingle(),
      ]);
      // 0016未適用でも他の画面は使えるよう、失敗時は従来の初期装備にする
      setSavedDefaults(d.error ? null : d.data?.equipment ?? null);
      if (t.error || p.error) { setError("カタログを読み込めませんでした"); setLoading(false); return; }
      setThemes((t.data ?? []).filter((r) => r.id !== "starter").map((r, i) => ({
        id: r.id, name: r.name, kind: r.kind, description: r.description ?? "", startsAt: r.starts_at, endsAt: r.ends_at, published: r.published, imagePath: r.image_url ?? undefined, imageUrl: imageUrlOf(r.image_url ?? null),
        emoji: KNOWN.get(r.id)?.emoji ?? (r.kind === "event" ? "🎉" : "🎀"), color: KNOWN.get(r.id)?.color ?? COLORS[i % COLORS.length],
      })));
      setParts(sortByRarity((p.data ?? []) as RawPart[])); setError(""); setLoading(false);
    } catch {
      setError("カタログを読み込めませんでした");
      setLoading(false);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const value = useMemo<Catalog>(() => {
    if (!supabaseConfigured) {
      const items = sortByRarity(DEMO_ITEMS);
      return { themes, items, starterItems: DEMO_STARTER, rawParts: [], itemById: new Map(items.map((i) => [i.id, i])), allItemById: new Map([...items, ...DEMO_STARTER].map((i) => [i.id, i])), defaultEquipment: DEFAULT_EQUIPMENT, defaultsReady: false, loading, error, reload, isActive };
    }
    const toItem = (r: RawPart): Item => ({
      id: r.id, themeId: r.theme_id, name: r.name, category: r.category, rarity: r.rarity,
      imageUrl: imageUrlOf(r.image_path), adjustment: normalizePartAdjustment(r.adjustment, r.category, r.name),
      layerOrder: Number.isFinite(r.layer_order) ? r.layer_order : undefined,
    });
    const items = parts.filter((r) => r.theme_id !== "starter" && r.in_pool).map(toItem);
    const starterItems = parts.filter((r) => r.theme_id === "starter").map(toItem);
    return { themes, items, starterItems, rawParts: parts, itemById: new Map(items.map((i) => [i.id, i])),
      allItemById: new Map([...parts.map(toItem)].map((i) => [i.id, i])),
      defaultEquipment: savedDefaults ? resolveDefaultEquipment(savedDefaults, starterItems) : DEFAULT_EQUIPMENT, defaultsReady: !!savedDefaults, loading, error, reload, isActive };
  }, [themes, parts, savedDefaults, loading, error, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
