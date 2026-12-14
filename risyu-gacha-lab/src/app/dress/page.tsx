"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGame } from "@/lib/demo/useGame";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { useCatalog } from "@/lib/catalog";
import { sortByRarity } from "@/lib/composition";
import { equippedIds, isEquipped, layerAdjustments, layerUrls, toggleItem, type Equipment } from "@/lib/avatar/equipment";
import type { Category } from "@/lib/gacha/engine";
import { Avatar } from "@/components/Avatar";
import { ItemTile } from "@/components/ItemTile";
import { Loading } from "@/components/Loading";
import { OutfitModal } from "@/components/OutfitModal";
import { setDressDirty } from "@/lib/dirty";

const CATS = Object.keys(CATEGORY_LABEL) as Category[];

function DressInner() {
  const { state, saveEquipment, addOutfit, removeOutfit, renameOutfit, reorderOutfits } = useGame();
  const tryId = useSearchParams().get("try");
  const { items: ITEMS, starterItems: STARTER_ITEMS, allItemById, defaultEquipment, loading } = useCatalog();
  const [eq, setEq] = useState<Equipment | null>(null); // 一時状態（保存まで本データに反映しない）
  const [undoStack, setUndoStack] = useState<Equipment[]>([]);
  const [cat, setCat] = useState<Category>("top");
  const [msg, setMsg] = useState("");
  const [outfitsOpen, setOutfitsOpen] = useState(false);
  useEffect(() => {
    if (!state || eq || loading) return;
    let e = state.equipment;
    const t = tryId ? allItemById.get(tryId) : undefined;
    if (t && state.owned[t.id]) { if (!isEquipped(e, t.id)) e = toggleItem(e, t).eq; setCat(t.category); }
    setEq(e);
  }, [state, eq, tryId, loading, allItemById]);
  const dirty = !!state && !!eq && JSON.stringify(eq) !== JSON.stringify(state.equipment);
  useEffect(() => {
    setDressDirty(dirty);
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => { window.removeEventListener("beforeunload", h); setDressDirty(false); };
  }, [dirty]);
  const list = useMemo(() => sortByRarity([...STARTER_ITEMS, ...ITEMS]).filter((i) => i.category === cat && state?.owned[i.id]), [cat, state, ITEMS, STARTER_ITEMS]);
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
  const saveOutfit = async () => {
    if (unowned.length) return;
    const name = prompt("コーディネート名", `コーデ${state.outfits.length + 1}`)?.trim();
    if (!name) return;
    setMsg(await addOutfit(name, eq) ? "コーデを保存しました ✨" : "コーデを保存できませんでした。通信を確認してください");
  };
  const wearOutfit = (id: string) => {
    const o = state.outfits.find((x) => x.id === id); if (!o) return;
    if (equippedIds(o.equipment).some((x) => !state.owned[x])) return "未入手のアイテムを含むコーデは着られません";
    setMsg(""); applyEq(o.equipment);
  };
  const moveOutfit = (id: string, dir: -1 | 1) => {
    const ids = state.outfits.map((o) => o.id), i = ids.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]]; void reorderOutfits(ids);
  };
  return (
    <main className="space-y-3">
      <div className="card overflow-hidden p-3" style={{ background: "linear-gradient(#FFF8FA,#FFE3EC)" }}>
        <div className="mb-1 flex items-center justify-between gap-1"><div className="flex gap-1">
          <button className="btn btn-white btn-sm" disabled={!dirty || unowned.length > 0} onClick={save}>保存</button>
          <button className="btn btn-white btn-sm" onClick={() => { applyEq(defaultEquipment); setMsg(""); }}>初期状態に</button>
          <button className="btn btn-white btn-sm" disabled={!undoStack.length} onClick={undo}>戻す</button>
          </div>
          <button className="btn btn-pink btn-sm" onClick={() => setOutfitsOpen(true)}>コーデ</button>
        </div>
        <div className="flex justify-center">
          <Avatar scale={4} layers={layerUrls(eq, (id) => allItemById.get(id))} adjustments={layerAdjustments(eq, (id) => allItemById.get(id))} />
        </div>
      </div>
      {unowned.length > 0 && <p role="status" className="rounded-xl bg-honey p-2 text-center text-sm">未入手のアイテムが含まれています（保存できません。外してください）</p>}
      {msg && <p role="status" className="text-center text-sm text-berry">{msg}</p>}
      <div className="flex gap-1 overflow-x-auto pb-1">{CATS.map((c) => (
        <button key={c} onClick={() => setCat(c)} className={`btn shrink-0 px-3 py-2 text-sm ${c === cat ? "btn-pink" : "btn-white"}`}>{CATEGORY_LABEL[c]}</button>))}</div>
      {cat === "acc" || cat === "hair_acc" ? <p className="text-xs">アクセサリー {eq.acc.length}/6</p> : null}
      {!list.length && <p className="card p-4 text-center text-sm">このカテゴリのアイテムはまだありません。ガチャで集めよう！</p>}
      <div className="grid grid-cols-4 gap-2">
        {list.map((i) => (
          <button key={i.id} onClick={() => pick(i.id)} aria-pressed={isEquipped(eq, i.id)} className={`rounded-2xl ${isEquipped(eq, i.id) ? "ring-4 ring-berry" : ""}`}>
            <ItemTile item={i} badge={isEquipped(eq, i.id) ? "装備中" : undefined} />
          </button>
        ))}
      </div>
      {outfitsOpen && (
        <OutfitModal outfits={state.outfits} canSave={unowned.length === 0} onWear={wearOutfit} onSave={saveOutfit}
          onRename={(id, name) => void renameOutfit(id, name)} onMove={moveOutfit} onDelete={(id) => void removeOutfit(id)} onClose={() => setOutfitsOpen(false)} />
      )}
    </main>
  );
}
export default function DressPage() { return <Suspense fallback={null}><DressInner /></Suspense>; }
