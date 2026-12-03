"use client";
import Link from "next/link";
import { useAuth } from "@/lib/supabase/auth";
import { useGame } from "@/lib/demo/useGame";
import { useCatalog } from "@/lib/catalog";
import { ItemTile } from "@/components/ItemTile";
import { layerAdjustments, layerUrls } from "@/lib/avatar/equipment";
import { Avatar } from "@/components/Avatar";

export default function Home() {
  const { state, loadError, reset, demo } = useGame();
  const { signOut } = useAuth();
  const { items: ITEMS, themes, itemById, allItemById, isActive } = useCatalog();
  if (!state) return <p className="p-8 text-center">{loadError || "読み込み中…"}</p>;
  const ownedKinds = ITEMS.filter((i) => state.owned[i.id]).length;
  const rate = ITEMS.length ? Math.round((ownedKinds / ITEMS.length) * 100) : 0;
  const recent = state.history.slice(0, 4);
  return (
    <main className="space-y-4">
      <header className="text-center">
        <h1 className="font-pixel text-3xl text-berry">Risyu+ Gacha Lab</h1>
        <p className="text-sm">ようこそ、{state.nickname}さん ✨</p>
      </header>
      <section className="card flex items-center gap-4 p-4">
        <Avatar scale={2} layers={layerUrls(state.equipment, (id) => allItemById.get(id))} adjustments={layerAdjustments(state.equipment, (id) => allItemById.get(id))} />
        <dl className="flex-1 space-y-2 text-sm">
          <div className="flex justify-between"><dt>コイン</dt><dd className="font-bold">💎 {state.coins.toLocaleString()}</dd></div>
          <div className="flex justify-between"><dt>無料10連</dt><dd className="font-bold">🎟 あと{state.freeTens}回</dd></div>
          <div className="flex justify-between"><dt>図鑑</dt><dd className="font-bold">{rate}% COMPLETE</dd></div>
        </dl>
      </section>
      <section>
        <h2 className="mb-2 font-bold">開催中のガチャ</h2>
        <div className="grid grid-cols-2 gap-3">
          {themes.filter(isActive).map((t) => (
            <Link key={t.id} href={`/gacha?theme=${t.id}`} className="card p-3 text-center" style={{ background: t.color }}>
              <div className="text-4xl">{t.emoji}</div>
              <div className="text-sm font-bold">{t.name}</div>
              <div className="text-[11px]">{t.kind === "event" ? "イベント" : "常設"}</div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-bold">最近獲得したアイテム</h2>
        {recent.length ? (
          <div className="grid grid-cols-4 gap-2">{recent.map((h) => itemById.get(h.itemId) && <ItemTile key={h.id} item={itemById.get(h.itemId)!} />)}</div>
        ) : <p className="card p-4 text-center text-sm">まだ何も持っていません。ガチャを引いてみよう！</p>}
      </section>
      <Link href="/gacha" className="btn btn-pink block text-center">ガチャを引く 🎁</Link>
      <Link href="/album" className="btn btn-white block text-center">📷 アルバム</Link>
      {demo
        ? <button className="mx-auto block text-xs underline opacity-60" onClick={() => confirm("デモデータを初期化しますか？") && reset()}>デモデータを初期化</button>
        : <button className="mx-auto block min-h-11 text-xs underline opacity-60" onClick={signOut}>ログアウト</button>}
    </main>
  );
}
