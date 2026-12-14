"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/lib/demo/useGame";
import { useCatalog } from "@/lib/catalog";
import { Tickets } from "@/components/Ticket";
import { PITY_LIMIT, PRICE_SINGLE, PRICE_TEN, type Category } from "@/lib/gacha/engine";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import type { DrawResult } from "@/lib/demo/store";
import { ItemTile } from "@/components/ItemTile";
import { GachaResult } from "@/components/GachaResult";
import { Loading } from "@/components/Loading";
import { Avatar } from "@/components/Avatar";
import { isEquipped, layerAdjustments, layerUrls, tryOn, type Equipment } from "@/lib/avatar/equipment";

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
  const [trial, setTrial] = useState<Equipment | null>(null); // お試し中の装備（保存しない）
  const [trialCat, setTrialCat] = useState<Category | "all">("all");
  const [trialMsg, setTrialMsg] = useState("");
  const inTab = active.filter((t) => t.kind === tab);
  const theme = inTab.find((t) => t.id === themeId) ?? inTab[0];
  const pool = useMemo(() => items.filter((i) => i.themeId === theme?.id), [items, theme]);
  useEffect(() => { setTrial(null); setTrialCat("all"); setTrialMsg(""); }, [theme?.id]);
  if (!state || loading) return <Loading />;
  const worn = trial ?? state.equipment;
  const get = (id: string) => allItemById.get(id);
  const categories = (Object.keys(CATEGORY_LABEL) as Category[]).filter((c) => pool.some((i) => i.category === c));
  const shown = pool.filter((i) => trialCat === "all" || i.category === trialCat);

  const ask = (count: 1 | 10) => { setError(""); setPending({ requestId: crypto.randomUUID(), count }); };
  const confirmDraw = async () => {
    if (!pending || busy) return; // 二重タップ防止
    setBusy(true);
    const r = await draw({ ...pending, themeId: theme!.id });
    setBusy(false);
    if (r.error === "network") { setError("通信に失敗しました。もう一度「引く」を押してください（二重消費はされません）"); return; } // pendingを保持＝同じrequestIdで再送
    setPending(null);
    if (r.error) { setError(({ insufficient_coins: "チケットが足りません", theme_unavailable: "このガチャは開催期間外です", no_items: "このガチャに排出パーツがありません" } as Record<string, string>)[r.error] ?? "排出対象がありません"); return; }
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
                ? <img src={t.imageUrl} alt={t.name} className="aspect-video w-full object-cover" />
                : <div className="flex aspect-video items-center justify-center text-7xl">{t.emoji}</div>}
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
      <section className="card overflow-hidden text-center" style={{ background: theme.color }}>
        {theme.imageUrl && <img src={theme.imageUrl} alt="" className="aspect-video w-full object-cover" />}
        <div className="p-2">
          <h1 className="text-lg font-bold">{theme.imageUrl ? "" : `${theme.emoji} `}{theme.name}</h1>
          <p className="text-xs">{theme.description}</p>
          <p className="text-xs">{theme.endsAt ? `〜${new Date(theme.endsAt).toLocaleDateString("ja-JP")}　` : ""}{remaining(theme.endsAt)}</p>
        </div>
      </section>
      <section aria-label="お試し着せ替え" className="card sticky top-2 z-20 flex justify-center p-2" style={{ background: "linear-gradient(#FFF8FA,#FFE3EC)" }}>
        <span className="absolute left-3 top-2 text-xs font-bold text-berry">お試し着せ替え</span>
        <Avatar scale={2} layers={layerUrls(worn, get)} adjustments={layerAdjustments(worn, get)} />
        <button className="btn btn-white absolute bottom-2 right-2 min-h-10 px-3 py-1 text-xs" disabled={!trial} onClick={() => { setTrial(null); setTrialMsg(""); }}>元に戻す</button>
      </section>
      <section className="card space-y-1 p-3">
        <div className="flex items-center justify-between text-sm font-bold">
          <span>天井まであと{PITY_LIMIT - state.pity}回</span><span className="text-xs">{state.pity} / {PITY_LIMIT}</span>
        </div>
        <div role="progressbar" aria-label="天井ゲージ" aria-valuemin={0} aria-valuemax={PITY_LIMIT} aria-valuenow={state.pity} className="h-3 overflow-hidden rounded-full bg-petal">
          <div className="h-full rounded-full bg-berry" style={{ width: `${(state.pity / PITY_LIMIT) * 100}%` }} />
        </div>
        <p className="text-xs opacity-70">{PITY_LIMIT}回目はSSR以上が確定（全ガチャ共通）</p>
      </section>
      <div className="text-right text-sm font-bold"><Tickets n={state.coins} /></div>
      {error && <p role="alert" className="rounded-xl bg-petal p-2 text-center text-sm text-berry">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-pink" disabled={state.coins < PRICE_SINGLE || pool.length === 0} onClick={() => ask(1)}>1回<br /><small>{PRICE_SINGLE}チケット</small></button>
        <button className="btn btn-pink" disabled={state.coins < PRICE_TEN || pool.length === 0} onClick={() => ask(10)}>10連<br /><small>{PRICE_TEN}チケット</small></button>
      </div>
      <section className="space-y-2">
        <h2 className="font-bold">このシリーズのパーツ（{pool.length}種）</h2>
        <p className="text-xs opacity-70">タップすると上のアバターで試せます（保存はされません）。</p>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {(["all", ...categories] as const).map((c) => (
            <button key={c} onClick={() => setTrialCat(c)} className={`btn shrink-0 px-3 py-2 text-sm ${c === trialCat ? "btn-pink" : "btn-white"}`}>{c === "all" ? "すべて" : CATEGORY_LABEL[c]}</button>
          ))}
        </div>
        {trialMsg && <p role="status" className="text-center text-sm text-berry">{trialMsg}</p>}
        <div className="grid grid-cols-4 gap-2">
          {shown.map((i) => (
            <button key={i.id} aria-pressed={isEquipped(worn, i.id)} className={`rounded-2xl ${isEquipped(worn, i.id) ? "ring-4 ring-berry" : ""}`}
              onClick={() => { const r = tryOn(worn, i); setTrial(r.eq); setTrialMsg(r.error ?? ""); }}>
              <ItemTile item={i} badge={state.owned[i.id] ? "所持" : undefined} />
            </button>
          ))}
        </div>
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
