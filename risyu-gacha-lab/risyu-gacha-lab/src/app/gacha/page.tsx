"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/lib/demo/useGame";
import { ITEMS, THEMES, itemById } from "@/lib/gacha/demoData";
import { PRICE_SINGLE, PRICE_TEN } from "@/lib/gacha/engine";
import type { DrawResult } from "@/lib/demo/store";
import { ItemTile } from "@/components/ItemTile";
import Link from "next/link";

type Pending = { requestId: string; count: 1 | 10; useFree: boolean };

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
  const [tab, setTab] = useState<"event" | "permanent">(THEMES.find((t) => t.id === q)?.kind ?? "event");
  const [themeId, setThemeId] = useState(q && THEMES.some((t) => t.id === q) ? q : THEMES.find((t) => t.kind === tab)!.id);
  const [pending, setPending] = useState<Pending | null>(null);
  const [result, setResult] = useState<DrawResult | null>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const theme = THEMES.find((t) => t.id === themeId)!;
  const pool = useMemo(() => ITEMS.filter((i) => i.themeId === themeId), [themeId]);
  if (!state) return <p className="p-8 text-center">読み込み中…</p>;

  const ask = (count: 1 | 10, useFree: boolean) => { setError(""); setPending({ requestId: crypto.randomUUID(), count, useFree }); };
  const confirmDraw = async () => {
    if (!pending || busy) return; // 二重タップ防止
    setBusy(true);
    const r = await draw({ ...pending, themeId });
    setBusy(false);
    if (r.error === "network") { setError("通信に失敗しました。もう一度「引く」を押してください（二重消費はされません）"); return; } // pendingを保持＝同じrequestIdで再送
    setPending(null);
    if (r.error) { setError(({ insufficient_coins: "コインが足りません", no_free_ticket: "無料10連がありません", theme_unavailable: "このガチャは開催期間外です" } as Record<string, string>)[r.error] ?? "排出対象がありません"); return; }
    setResult(r.result!); setShown(0);
  };

  if (result) {
    const all = shown >= result.pulls.length;
    const cur = result.pulls[Math.min(shown, result.pulls.length - 1)];
    return (
      <main className="space-y-4 text-center">
        <h1 className="font-bold">{THEMES.find((t) => t.id === result.themeId)!.name}の結果</h1>
        {!all ? (
          <>
            <p className="text-sm">{shown + 1} / {result.pulls.length}</p>
            <button key={shown} onClick={() => setShown(shown + 1)} className={`mx-auto block w-44 r-${cur.rarity} glow-${cur.rarity} reveal rounded-2xl`}>
              <ItemTile item={itemById.get(cur.itemId)!} badge={cur.isNew ? "NEW" : "重複"} className={`text-lg`} />
            </button>
            <p className="text-xs">タップで次へ</p>
            <button className="btn btn-white" onClick={() => setShown(result.pulls.length)}>スキップ</button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-5 gap-2">
              {result.pulls.map((p, i) => <ItemTile key={i} item={itemById.get(p.itemId)!} badge={p.isNew ? "NEW" : undefined} />)}
            </div>
            <div className="flex gap-3">
              <button className="btn btn-pink flex-1" onClick={() => setResult(null)}>もう一度引く</button>
              <Link href="/" className="btn btn-white flex-1 text-center">ホームへ</Link>
            </div>
          </>
        )}
      </main>
    );
  }

  return (
    <main className="space-y-4">
      <div className="flex gap-2">
        {(["event", "permanent"] as const).map((k) => (
          <button key={k} className={`btn flex-1 ${tab === k ? "btn-pink" : "btn-white"}`}
            onClick={() => { setTab(k); setThemeId(THEMES.find((t) => t.kind === k)!.id); }}>{k === "event" ? "イベント" : "常設"}</button>
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {THEMES.filter((t) => t.kind === tab).map((t) => (
          <button key={t.id} onClick={() => setThemeId(t.id)} className={`card shrink-0 px-3 py-2 text-sm font-bold ${t.id === themeId ? "" : "opacity-60"}`}>{t.emoji} {t.name}</button>
        ))}
      </div>
      <section className="card p-4 text-center" style={{ background: theme.color }}>
        <div className="text-6xl">{theme.emoji}</div>
        <h1 className="text-xl font-bold">{theme.name}</h1>
        <p className="text-sm">{theme.description}</p>
        <p className="text-xs">{theme.endsAt ? `〜${new Date(theme.endsAt).toLocaleDateString("ja-JP")}　` : ""}{remaining(theme.endsAt)}</p>
      </section>
      <div className="flex justify-between text-sm font-bold"><span>💎 {state.coins.toLocaleString()}</span><span>🎟 無料10連 あと{state.freeTens}回</span></div>
      {error && <p role="alert" className="rounded-xl bg-petal p-2 text-center text-sm text-berry">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-pink" disabled={state.coins < PRICE_SINGLE} onClick={() => ask(1, false)}>1回<br /><small>{PRICE_SINGLE}pt</small></button>
        <button className="btn btn-pink" disabled={state.coins < PRICE_TEN} onClick={() => ask(10, false)}>10連<br /><small>{PRICE_TEN}pt</small></button>
      </div>
      <button className="btn btn-white w-full" disabled={state.freeTens < 1} onClick={() => ask(10, true)}>🎟 無料10連を引く（あと{state.freeTens}回）</button>
      <section>
        <h2 className="mb-2 font-bold">排出対象（{pool.length}種）</h2>
        <div className="grid grid-cols-4 gap-2">{pool.map((i) => <ItemTile key={i.id} item={i} />)}</div>
      </section>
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
