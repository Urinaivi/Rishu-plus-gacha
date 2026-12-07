"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/lib/demo/useGame";
import { useCatalog } from "@/lib/catalog";
import { PRICE_SINGLE, PRICE_TEN } from "@/lib/gacha/engine";
import type { DrawResult } from "@/lib/demo/store";
import { ItemTile } from "@/components/ItemTile";
import { GachaResult } from "@/components/GachaResult";
import { Loading } from "@/components/Loading";
import { Avatar } from "@/components/Avatar";
import { layerAdjustments, layerUrls } from "@/lib/avatar/equipment";

type Pending = { requestId: string; count: 1 | 10 };

function remaining(end: string | null) {
  if (!end) return "常設";
  const ms = new Date(end).getTime() - Date.now();
  if (ms <= 0) return "終了";
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5);
  return `残り${d}日${h}時間`;
}

function GachaInner() {
  const { state, draw } = useGame();
  const q = useSearchParams().get("theme");
  const { themes, items, allItemById, isActive, loading } = useCatalog();
  const active = useMemo(() => themes.filter(isActive), [themes, isActive]);
  const [tab, setTab] = useState<"event" | "permanent">("event");
  const [themeId, setThemeId] = useState<string | null>(null);
  const init = useRef(false);
  useEffect(() => { // クエリ指定のテーマを初回のみ反映
    if (loading || init.current) return; init.current = true;
    const t = active.find((x) => x.id === q); if (t) { setTab(t.kind); setThemeId(t.id); }
  }, [loading, active, q]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [result, setResult] = useState<DrawResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inTab = active.filter((t) => t.kind === tab);
  const theme = inTab.find((t) => t.id === themeId) ?? inTab[0];
  const pool = useMemo(() => items.filter((i) => i.themeId === theme?.id), [items, theme]);
  if (!state || loading) return <Loading />;

  const ask = (count: 1 | 10) => { setError(""); setPending({ requestId: crypto.randomUUID(), count }); };
  const confirmDraw = async () => {
    if (!pending || busy) return; // 二重タップ防止
    setBusy(true);
    const r = await draw({ ...pending, themeId: theme!.id });
    setBusy(false);
    if (r.error === "network") { setError("通信に失敗しました。もう一度「引く」を押してください（二重消費はされません）"); return; } // pendingを保持＝同じrequestIdで再送
    setPending(null);
    if (r.error) { setError(({ insufficient_coins: "コインが足りません", theme_unavailable: "このガチャは開催期間外です", no_items: "このガチャに排出パーツがありません" } as Record<string, string>)[r.error] ?? "排出対象がありません"); return; }
    setResult(r.result!);
  };

  if (result) return <GachaResult result={result} onAgain={() => setResult(null)} />;

  if (!themeId || !theme) {
    return (
      <main className="space-y-4">
        <header className="section-heading compact"><div><p>GACHAROOM</p><h1>ガチャを選ぶ</h1></div></header>
        <div className="grid grid-cols-2 gap-2">
          {(["event", "permanent"] as const).map((k) => (
            <button key={k} className={`btn ${tab === k ? "btn-pink" : "btn-white"}`} onClick={() => setTab(k)}>{k === "event" ? "イベント" : "常設"}</button>
          ))}
        </div>
        <div className="space-y-3">
          {inTab.map((t) => (
            <button key={t.id} onClick={() => setThemeId(t.id)} className="card block w-full overflow-hidden text-left" style={{ background: t.color }}>
              {t.imageUrl
                ? <img src={t.imageUrl} alt={t.name} className="h-44 w-full object-cover" />
                : <div className="flex h-44 items-center justify-center text-7xl">{t.emoji}</div>}
              <div className="p-4"><p className="text-xs opacity-70">{remaining(t.endsAt)}</p><h2 className="mt-1 text-lg font-bold">{t.name}</h2><p className="mt-1 text-sm">{t.description}</p></div>
            </button>
          ))}
        </div>
        {!inTab.length && <p className="card p-4 text-center text-sm">開催中のガチャはありません</p>}
      </main>
    );
  }

  return (
    <main className="space-y-4">
      <button className="text-sm underline" onClick={() => { setThemeId(null); setError(""); }}>← ガチャを選び直す</button>
      {!theme && <p className="card p-4 text-center text-sm">開催中のガチャはありません</p>}
      {theme && <>
      <section className="card p-4 text-center" style={{ background: theme.color }}>
        {theme.imageUrl ? <img src={theme.imageUrl} alt={theme.name} className="mx-auto max-h-44 rounded-2xl object-cover" /> : <div className="text-6xl">{theme.emoji}</div>}
        <h1 className="text-xl font-bold">{theme.name}</h1>
        <p className="text-sm">{theme.description}</p>
        <p className="text-xs">{theme.endsAt ? `〜${new Date(theme.endsAt).toLocaleDateString("ja-JP")}　` : ""}{remaining(theme.endsAt)}</p>
      </section>
      <div className="text-right text-sm font-bold">💎 {state.coins.toLocaleString()}</div>
      {error && <p role="alert" className="rounded-xl bg-petal p-2 text-center text-sm text-berry">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-pink" disabled={state.coins < PRICE_SINGLE || pool.length === 0} onClick={() => ask(1)}>1回<br /><small>{PRICE_SINGLE}pt</small></button>
        <button className="btn btn-pink" disabled={state.coins < PRICE_TEN || pool.length === 0} onClick={() => ask(10)}>10連<br /><small>{PRICE_TEN}pt</small></button>
      </div>
      <section className="card flex items-center gap-3 p-3">
        <div className="overflow-hidden" style={{ width: 96, height: 144 }}>
          <Avatar
            scale={1.5}
            layers={layerUrls(state.equipment, (id) => allItemById.get(id))}
            adjustments={layerAdjustments(state.equipment, (id) => allItemById.get(id))}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold">お試しで着せ替え</p>
          <p className="mt-1 text-xs opacity-70">排出されたパーツを着せ替え画面で試せます。</p>
          <Link href={pool[0] ? `/dress?try=${encodeURIComponent(pool[0].id)}` : "/dress"} className="btn btn-white mt-2 inline-block px-3 py-2 text-sm">
            いま試着する
          </Link>
        </div>
      </section>
      <section>
        <h2 className="mb-2 font-bold">排出対象（{pool.length}種）</h2>
        <div className="grid grid-cols-4 gap-2">{pool.map((i) => <ItemTile key={i.id} item={i} />)}</div>
      </section>
      </>}
      {pending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-plum/40 p-6" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xs space-y-4 p-6 text-center">
            <p className="text-lg font-bold">ガチャを引きますか？</p>
            <div className="flex gap-3">
              <button className="btn btn-white flex-1" onClick={() => setPending(null)}>やめる</button>
              <button className="btn btn-pink flex-1" disabled={busy} onClick={confirmDraw}>引く</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
export default function GachaPage() { return <Suspense fallback={null}><GachaInner /></Suspense>; }
