"use client";
import { useState } from "react";
import { useCatalog } from "@/lib/catalog";
import { PART_HEIGHT, PART_WIDTH } from "@/lib/avatar/adjustment";
import type { Item, Rarity } from "@/lib/gacha/engine";

export function ItemTile({ item, rarity, badge, className = "" }: { item: Item; rarity?: Rarity; badge?: string; className?: string }) {
  const { themes } = useCatalog();
  const r = rarity ?? item.rarity;
  const [wide, setWide] = useState(false); // 余白付きの広いキャンバス画像は、ボディ付近を拡大して見せる
  return (
    <div className={`tile r-${r} relative flex aspect-square flex-col items-center justify-center p-1 text-center ${className}`}>
      {item.imageUrl ? (
        <span className="block aspect-square h-3/5 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.imageUrl} alt={item.name} onLoad={(e) => setWide(e.currentTarget.naturalWidth === PART_WIDTH && e.currentTarget.naturalHeight === PART_HEIGHT)}
            className={`pixel-img h-full w-full object-contain ${wide ? "" : "scale-100"}`} style={wide ? { transform: "scale(1.6)", transformOrigin: "48% 52%" } : undefined} />
        </span>
      ) : <span className="text-3xl">{themes.find((t) => t.id === item.themeId)?.emoji}</span>}
      <span className="mt-1 line-clamp-2 text-[11px] font-bold leading-tight">{item.name}</span>
      <span className="absolute left-1 top-1 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: "var(--c)" }}>{r === "SECRET" ? "SEC" : r}</span>
      {badge && <span className="absolute right-1 top-1 rounded-full bg-berry px-1.5 text-[10px] font-bold text-white">{badge}</span>}
    </div>
  );
}
