"use client";
import { useCatalog } from "@/lib/catalog";
import type { Item, Rarity } from "@/lib/gacha/engine";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";

export function ItemTile({ item, rarity, badge, className = "" }: { item: Item; rarity?: Rarity; badge?: string; className?: string }) {
  const { themes } = useCatalog();
  const r = rarity ?? item.rarity;
  return (
    <div className={`tile r-${r} relative flex aspect-square flex-col items-center justify-center p-1 text-center ${className}`}>
      {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="pixel-img h-3/5" /> : <span className="text-3xl">{themes.find((t) => t.id === item.themeId)?.emoji}</span>}
      <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight">{item.name}</span>
      <span className="text-[10px] opacity-60">{CATEGORY_LABEL[item.category]}</span>
      <span className="absolute left-1 top-1 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: "var(--c)" }}>{r === "SECRET" ? "SEC" : r}</span>
      {badge && <span className="absolute right-1 top-1 rounded-full bg-berry px-1.5 text-[10px] font-bold text-white">{badge}</span>}
    </div>
  );
}
