"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { Avatar } from "@/components/Avatar";
import { layerAdjustments, layerUrls, type Equipment } from "@/lib/avatar/equipment";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import type { Category } from "@/lib/gacha/engine";
import { field } from "./common";

const SLOTS: Category[] = ["back_hair", "front_hair", "eyes", "mouth", "cheek", "top", "bottom", "onepiece", "shoes"];

export function StarterEditor({ onMsg }: { onMsg: (m: string) => void }) {
  const { starterItems, allItemById, defaultEquipment, defaultsReady, loading, reload } = useCatalog();
  const [draft, setDraft] = useState<Equipment["slots"] | null>(null);
  const [busy, setBusy] = useState(false);
  const slots = draft ?? defaultEquipment.slots;
  const equipment: Equipment = { slots, acc: [] };
  const get = (id: string) => allItemById.get(id);

  const pick = (category: Category, id: string) => {
    const next = { ...slots };
    if (id) next[category] = id; else delete next[category];
    setDraft(next);
  };
  const save = async () => {
    setBusy(true);
    const { error } = await sb().rpc("admin_set_default_equipment", { p_slots: slots });
    setBusy(false);
    if (error) return onMsg(`初期アバターの保存に失敗：${error.message}`);
    await reload(); setDraft(null);
    onMsg("初期アバターを保存しました");
  };

  return (
    <section className="space-y-2">
      <h2 className="font-bold">初期アバター</h2>
      <p className="text-xs">新しいアカウント・ユーザーのリセット・お着換えの「初期状態に」で使います。今のユーザーの着ている服は変わりません。選べる画像を増やすには、上の「アイテム」で「スターター（初期パーツ）」を選んで追加してください。</p>
      {!loading && !defaultsReady && <p role="alert" className="rounded-xl bg-honey p-2 text-sm">この機能を使うには、Supabaseで 0016_shoes_layer_and_default_avatar.sql を実行してください。</p>}
      <div className="card flex flex-wrap items-start justify-center gap-3 p-3">
        <Avatar scale={2} layers={layerUrls(equipment, get)} adjustments={layerAdjustments(equipment, get)} />
        <div className="min-w-40 flex-1 space-y-1">
          {SLOTS.map((category) => (
            <label key={category} className="grid grid-cols-[5.5rem_1fr] items-center gap-1 text-xs">
              <span>{CATEGORY_LABEL[category]}</span>
              <select className={field} value={slots[category] ?? ""} disabled={!defaultsReady} onChange={(e) => pick(category, e.target.value)}>
                <option value="">なし</option>
                {starterItems.filter((i) => i.category === category).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
            </label>
          ))}
        </div>
      </div>
      <button className="btn btn-pink w-full" disabled={busy || !draft || !defaultsReady} onClick={save}>{busy ? "保存中…" : "初期アバターを保存"}</button>
    </section>
  );
}
