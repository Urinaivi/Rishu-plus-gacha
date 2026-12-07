"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/lib/demo/useGame";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { useCatalog } from "@/lib/catalog";
import { DEFAULT_EQUIPMENT, equippedIds, isEquipped, layerAdjustments, layerUrls, moveAcc, toggleItem, type Equipment } from "@/lib/avatar/equipment";
import type { Category } from "@/lib/gacha/engine";
import { Avatar } from "@/components/Avatar";
import { ItemTile } from "@/components/ItemTile";
import { Loading } from "@/components/Loading";

const CATS = Object.keys(CATEGORY_LABEL) as Category[];

function DressInner() {
  const { state, saveEquipment, addOutfit, removeOutfit } = useGame();
  const tryId = useSearchParams().get("try");
  const { items: ITEMS, starterItems: STARTER_ITEMS, allItemById, loading } = useCatalog();
  const [eq, setEq] = useState<Equipment | null>(null); // 一時状態（保存まで本データに反映しない）
  const [undoStack, setUndoStack] = useState<Equipment[]>([]);
  const [cat, setCat] = useState<Category>("top");
  const [showAll, setShowAll] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!state || eq || loading) return;
    let e = state.equipment;
    const t = tryId ? allItemById.get(tryId) : undefined;
    if (t) { e = toggleItem(e, t).eq; setCat(t.category); setShowAll(true); }
    setEq(e);
  }, [state, eq, tryId, loading, allItemById]);
  const dirty = !!state && !!eq && JSON.stringify(eq) !== JSON.stringify(state.equipment);
  useEffect(() => {
    (window as unknown as { __dressDirty?: boolean }).__dressDirty = dirty;
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  const list = useMemo(() => [...STARTER_ITEMS, ...ITEMS].filter((i) => i.category === cat && (showAll || state?.owned[i.id])), [cat, showAll, state, ITEMS, STARTER_ITEMS]);
  if (!state || !eq || loading) return <Loading />;

  const unowned = equippedIds(eq).filter((id) => !state.owned[id]);
  const applyEq = (next: Equipment) => {
    setUndoStack((stack) => [...stack.slice(-49), eq]);
    setEq(next);
  };
  const undo = () => {
    const previous = undoStack.at(-1);
    if (!previous) return;
    setEq(previous);
    setUndoStack((stack) => stack.slice(0, -1));
    setMsg("1つ前の状態に戻しました");
  };
  const pick = (id: string) => { const r = toggleItem(eq, allItemById.get(id)!); setMsg(r.error ?? ""); applyEq(r.eq); };
  const save = async () => {
    if (unowned.length) return;
    const saved = await saveEquipment(eq);
    setMsg(saved ? "保存しました ✨" : "保存できませんでした。通信を確認してください");
    if (saved) setUndoStack([]);
  };
  const saveOutfit = () => {
    if (unowned.length) return; const name = prompt("コーディネート名", `コーデ${state.outfits.length + 1}`);
    if (name) addOutfit(name, eq);
  };
  return (
    <main className="space-y-3">
      <div className="relative card flex justify-center p-3" style={{ background: "linear-gradient(#FFF8FA,#FFE3EC)" }}>
        <div className="absolute right-2 top-2 z-10 flex max-w-[calc(100%-16px)] justify-end gap-1">
          <button className="btn btn-white min-h-10 px-2 py-1 text-xs" disabled={!dirty || unowned.length > 0} onClick={save}>保存</button>
          <button className="btn btn-white min-h-10 px-2 py-1 text-xs" onClick={() => { applyEq(DEFAULT_EQUIPMENT); setMsg(""); }}>初期状態に</button>
          <button className="btn btn-white min-h-10 px-2 py-1 text-xs" disabled={unowned.length > 0} onClick={saveOutfit}>コーデ保存</button>
          <button className="btn btn-white min-h-10 px-2 py-1 text-xs" disabled={!undoStack.length} onClick={undo}>戻す</button>
        </div>
        <Avatar scale={4} layers={layerUrls(eq, (id) => allItemById.get(id))} adjustments={layerAdjustments(eq, (id) => allItemById.get(id))} />
      </div>
      {unowned.length > 0 && <p role="status" className="rounded-xl bg-honey p-2 text-center text-sm">未入手アイテムを試着中です（保存できません）</p>}
      {msg && <p role="status" className="text-center text-sm text-berry">{msg}</p>}
      {state.outfits.length > 0 && (
        <div className="flex gap-2 overflow-x-auto">{state.outfits.map((o) => (
          <span key={o.id} className="card flex shrink-0 items-center gap-1 px-3 py-1 text-sm">
            <button onClick={() => applyEq(o.equipment)}>{o.name}</button>
            <button aria-label="削除" className="text-berry" onClick={() => removeOutfit(o.id)}>×</button>
          </span>))}</div>
      )}
      <div className="flex gap-1 overflow-x-auto pb-1">{CATS.map((c) => (
        <button key={c} onClick={() => setCat(c)} className={`btn shrink-0 px-3 py-2 text-sm ${c === cat ? "btn-pink" : "btn-white"}`}>{CATEGORY_LABEL[c]}</button>))}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="size-5" />未入手も試着する</label>
      {cat === "acc" || cat === "hair_acc" ? <p className="text-xs">アクセサリー {eq.acc.length}/6</p> : null}
      {eq.acc.length > 1 && (
        <div className="card space-y-1 p-2 text-sm">
          <p className="text-xs">アクセサリーの重ね順（上ほど手前）</p>
          {[...eq.acc].reverse().map((id) => (
            <div key={id} className="flex items-center gap-2">
              <span className="flex-1">{allItemById.get(id)?.name}</span>
              <button aria-label="手前へ" className="btn btn-white min-h-11 px-3 py-1 text-xs" onClick={() => applyEq(moveAcc(eq, id, "front"))}>▲</button>
              <button aria-label="奥へ" className="btn btn-white min-h-11 px-3 py-1 text-xs" onClick={() => applyEq(moveAcc(eq, id, "back"))}>▼</button>
            </div>
          ))}
        </div>
      )}
      {!list.length && <p className="card p-4 text-center text-sm">このカテゴリのアイテムはまだありません。ガチャで集めよう！</p>}
      <div className="grid grid-cols-4 gap-2">
        {list.map((i) => (
          <button key={i.id} onClick={() => pick(i.id)} aria-pressed={isEquipped(eq, i.id)} className={`rounded-2xl ${isEquipped(eq, i.id) ? "ring-4 ring-berry" : ""}`}>
            <ItemTile item={i} badge={!state.owned[i.id] ? "試着" : isEquipped(eq, i.id) ? "装備中" : undefined} />
          </button>
        ))}
      </div>
    </main>
  );
}
export default function DressPage() { return <Suspense fallback={null}><DressInner /></Suspense>; }
