"use client";
import { TicketIcon } from "@/components/Ticket";
import { useEffect, useState } from "react";
import Link from "next/link";
import { DrawModal } from "./DrawModal";
import { useCatalog } from "@/lib/catalog";
import { FX, particle } from "@/lib/fx";
import { useAlbum, renderResultImage } from "@/lib/album";
import type { DrawResult } from "@/lib/demo/store";
import { ItemTile } from "./ItemTile";

/** 1個ずつ開封 → 全結果一覧。いつでもスキップ可。演出はpointer-events無効で操作を妨げない。 */
export function GachaResult({ result, coins, pity, onDraw }: {
  result: DrawResult; coins: number; pity: number; onDraw: (count: 1 | 10) => Promise<string | undefined>;
}) {
  const { themes, itemById, items } = useCatalog();
  const album = useAlbum();
  const [shown, setShown] = useState(0);
  const [stage, setStage] = useState<0 | 1 | 2>(0); // 0=玉の演出 1=開封 2=天井演出
  const [again, setAgain] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const pulls = result.pulls, done = shown >= pulls.length, cur = pulls[shown];

  useEffect(() => {
    setStage(0); if (!cur) return;
    const t = setTimeout(() => setStage(cur.guarantee === "pity" ? 2 : 1), FX[cur.rarity].introMs);
    return () => clearTimeout(t);
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // 天井演出は少し見せてから開封へ
    if (stage !== 2) return;
    const t = setTimeout(() => setStage(1), 1900);
    return () => clearTimeout(t);
  }, [stage]);

  const bonus = pulls.reduce((sum, p) => sum + (p.points ?? 0), 0);
  const theme = themes.find((t) => t.id === result.themeId);
  const get = (id: string) => itemById.get(id) ?? items[0];

  const save = async () => {
    setSaveMsg("画像を作成中…");
    try {
      const blob = await renderResultImage(result, theme?.name ?? "", theme?.emoji ?? "🎀", get);
      await album.save(blob, { themeName: theme?.name ?? "", count: result.count, at: result.at });
      setSaveMsg("アルバムに保存しました ✨");
    } catch { setSaveMsg("保存に失敗しました。もう一度お試しください"); }
  };

  const hasPity = pulls.some((p) => p.guarantee === "pity");
  if (done) {
    return (
      <main className="space-y-4 text-center">
        <h1 className="font-bold">{theme?.name}の結果</h1>
        {hasPity && <p className="pity-result" role="status">天井！！！</p>}
        <div className={`grid gap-2 ${pulls.length === 1 ? "mx-auto w-44 grid-cols-1" : "grid-cols-5"}`}>
          {pulls.map((p, i) => (
            <div key={i}>
              <div className={`r-${p.rarity} rounded-2xl ${p.rarity === "SSR" || p.rarity === "SECRET" ? "glow-" + p.rarity : ""}`}>
                <ItemTile item={get(p.itemId)} badge={p.isNew ? "NEW" : undefined} />
              </div>
              {!p.isNew && p.points ? <p className="mt-1 whitespace-nowrap text-[10px] font-bold leading-tight text-berry">+{p.points}<small>チケット</small></p> : null}
            </div>
          ))}
        </div>
        {bonus > 0 && <p className="card p-2 text-sm font-bold text-berry">ダブりを <TicketIcon className="h-5 w-auto" /> {bonus.toLocaleString()}チケットに変換しました</p>}
        {saveMsg && <p role="status" className="text-sm text-berry">{saveMsg}</p>}
        <div className="grid grid-cols-2 gap-3">
          {pulls[0] && <Link href={`/dress?try=${encodeURIComponent(pulls[0].itemId)}`} className="btn btn-pink whitespace-nowrap px-2 text-center">着換えへ</Link>}
          <button className="btn btn-pink whitespace-nowrap px-2" onClick={() => setAgain(true)}>もう一度引く</button>
          <button className="btn btn-white" onClick={save}><img src="/ui/album.png" alt="" aria-hidden="true" className="mr-1 inline-block h-5 w-5 object-contain align-middle" />アルバムに保存</button>
          <Link href="/" className="btn btn-white text-center">ホームへ</Link>
        </div>
        {again && <DrawModal coins={coins} pity={pity} onDraw={onDraw} onClose={() => setAgain(false)} />}
      </main>
    );
  }

  const fx = FX[cur.rarity], item = get(cur.itemId);
  return (
    <main className="space-y-3 text-center">
      <div className="flex items-center justify-between text-sm"><span>{shown + 1} / {pulls.length}</span>
        <button className="btn btn-white min-h-11 px-4 py-1 text-sm" onClick={() => setShown(pulls.length)}>スキップ</button></div>
      <button type="button" aria-label="タップで進む" className={`stage stage-${cur.rarity} r-${cur.rarity} w-full`} onClick={() => (stage === 0 ? setStage(cur.guarantee === "pity" ? 2 : 1) : stage === 2 ? setStage(1) : setShown(shown + 1))}>
        {fx.rainbow && <div className="rainbow-bg" />}
        {stage === 2 ? (
          <div className="pity-overlay" aria-live="polite">
            <span className="pity-text">天井！！！</span>
            {Array.from({ length: 18 }, (_, i) => { const p = particle(i, 18); return <span key={i} className="pt" style={{ ["--dx" as string]: `${p.dx * 1.6}px`, ["--dy" as string]: `${p.dy * 1.6}px`, ["--d" as string]: `${p.delay}s` }}>{["⭐", "💖", "✨"][i % 3]}</span>; })}
          </div>
        ) : stage === 0 ? (
          <div className="orb" style={{ ["--orb" as string]: fx.orb }}><img src="/ui/gift.png" alt="" aria-hidden="true" className="h-16 w-16 object-contain" /></div>
        ) : (
          <div key={shown} className="flex flex-col items-center">
            {fx.flash && <div className="flash" />}
            {fx.banner && <div className="banner">{fx.banner}</div>}
            {Array.from({ length: fx.particles }, (_, i) => { const p = particle(i, fx.particles); return <span key={i} className="pt" style={{ ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--d" as string]: `${p.delay}s` }}>{fx.emojis[i % fx.emojis.length]}</span>; })}
            <div className={`w-44 glow-${cur.rarity} reveal rounded-2xl`}><ItemTile item={item} badge={cur.isNew ? "NEW" : undefined} /></div>
            {!cur.isNew && <p className="mt-2 text-sm font-bold text-berry">{cur.points ? `+${cur.points}チケット` : "重複"}</p>}
            <p className="mt-3 text-xs">タップで次へ</p>
          </div>
        )}
      </button>
      <div className="flex justify-center gap-1" aria-hidden>{pulls.map((_, i) => <span key={i} className={`size-2 rounded-full ${i < shown ? "bg-berry" : i === shown ? "bg-rose" : "bg-petal"}`} />)}</div>
    </main>
  );
}
