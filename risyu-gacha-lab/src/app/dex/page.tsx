"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useGame } from "@/lib/demo/useGame";
import { Loading } from "@/components/Loading";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { useCatalog } from "@/lib/catalog";
import { RARITIES, RARITY_ORDER, type Category, type Rarity } from "@/lib/gacha/engine";
import { ItemTile } from "@/components/ItemTile";

export default function Dex() {
  const { state } = useGame();
  const { items: ITEMS, themes: THEMES } = useCatalog();
  const [themeId, setThemeId] = useState("all");
  const [cat, setCat] = useState<Category | "all">("all");
  const [rar, setRar] = useState<Rarity | "all">("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"rarity" | "name" | "owned">("rarity");
  const owned = state?.owned ?? {};
  const list = useMemo(() => {
    const l = ITEMS.filter((i) => (themeId === "all" || i.themeId === themeId) && (cat === "all" || i.category === cat) && (rar === "all" || i.rarity === rar) && (!q || i.name.includes(q)));
    return l.sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, "ja") : sort === "owned" ? (owned[b.id] ? 1 : 0) - (owned[a.id] ? 1 : 0) : RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
  }, [ITEMS, themeId, cat, rar, q, sort, owned]);
  if (!state) return <Loading />;
  const pct = (id: string) => { const t = ITEMS.filter((i) => i.themeId === id); return t.length ? Math.floor((t.filter((i) => owned[i.id]).length / t.length) * 100) : 0; };
  const sel = "min-h-11 rounded-full border-2 border-rose bg-white px-3 text-sm";
  return (
    <main className="space-y-4">
      <h1 className="text-xl font-bold">アイテム図鑑</h1>
      <div className="grid grid-cols-2 gap-2">
        {THEMES.map((t) => (
          <button key={t.id} onClick={() => setThemeId(themeId === t.id ? "all" : t.id)} className={`card p-2 text-left text-sm ${themeId === t.id ? "ring-4 ring-rose" : ""}`} style={{ background: t.color }}>
            <div className="font-bold">{t.emoji} {t.name}{t.endsAt && new Date(t.endsAt) < new Date() ? "（終了）" : ""}</div>
            <div className="font-pixel text-berry">{pct(t.id)}% COMPLETE</div>
          </button>
        ))}
      </div>
      <input className={`${sel} w-full`} placeholder="名前で検索" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid grid-cols-3 gap-2">
        <select className={sel} value={cat} onChange={(e) => setCat(e.target.value as Category | "all")}><option value="all">全カテゴリ</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className={sel} value={rar} onChange={(e) => setRar(e.target.value as Rarity | "all")}><option value="all">全レア</option>{RARITIES.map((r) => <option key={r}>{r}</option>)}</select>
        <select className={sel} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="rarity">レア順</option><option value="owned">入手済み順</option><option value="name">名前順</option></select>
      </div>
      <p className="text-sm">{list.filter((i) => owned[i.id]).length} / {list.length} 入手済み</p>
      {!list.length && <p className="card p-4 text-center text-sm">条件に合うアイテムがありません</p>}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {list.map((i) => (
          <Link key={i.id} href={owned[i.id] ? `/dress?try=${i.id}` : `/gacha?theme=${i.themeId}`} aria-label={owned[i.id] ? `${i.name}に着換える` : "未入手のアイテムのガチャを見る"}>
            {owned[i.id]
              ? <ItemTile item={i} badge={owned[i.id] > 1 ? `×${owned[i.id]}` : undefined} />
              : <div className="tile relative flex aspect-square items-center justify-center text-center" style={{ ["--c" as string]: "#D9D2DD" }}>
                  <img src={i.imageUrl} alt="" className="pixel-img h-3/5" style={{ filter: "brightness(0) opacity(.18)" }} />
                  <span className="absolute bottom-1 text-[10px] opacity-60">未入手・ガチャへ</span>
                </div>}
          </Link>
        ))}
      </div>
    </main>
  );
}
