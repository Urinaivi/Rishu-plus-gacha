"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { RARITIES, type Category, type Rarity } from "@/lib/gacha/engine";
import { splitSheet, type Cell } from "@/lib/sprite";
import { cellToBlob, cellToDataUrl, fileToRgba } from "@/lib/spriteBrowser";
import { field, rid } from "./common";
import { defaultLayerOrder } from "@/lib/avatar/equipment";

interface Slot { cell: Cell; url: string; on: boolean; name: string; category: Category; rarity: Rarity }

export function SpriteImport({ onMsg }: { onMsg: (m: string) => void }) {
  const { themes, reload } = useCatalog();
  const [themeId, setThemeId] = useState("");
  const [prefix, setPrefix] = useState("新パーツ");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [notes, setNotes] = useState<{ errors: string[]; warnings: string[] }>({ errors: [], warnings: [] });
  const [busy, setBusy] = useState(false);
  const tid = themeId || themes[0]?.id || "";

  const load = async (file: File | null) => {
    setSlots([]); setNotes({ errors: [], warnings: [] }); if (!file) return;
    const img = await fileToRgba(file);
    const r = splitSheet(img.width, img.height, img.data);
    setNotes({ errors: r.errors, warnings: r.warnings });
    if (!r.ok) return;
    setSlots(r.cells.map((cell, i) => ({ cell, url: cellToDataUrl(cell), on: !cell.empty, name: `${prefix}${i + 1}`, category: "top", rarity: "N" })));
  };
  const patch = (i: number, p: Partial<Slot>) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const selected = slots.filter((s) => s.on);

  const register = async () => {
    if (!tid || !selected.length) return;
    setBusy(true); let ok = 0;
    for (const s of selected) {
      const id = `${tid}-${rid()}`, path = `items/${id}-${Date.now()}.png`;
      const up = await sb().storage.from("parts").upload(path, await cellToBlob(s.cell), { contentType: "image/png" });
      if (up.error) { onMsg(`${ok}件登録後に失敗：${up.error.message}`); break; }
      const { error } = await sb().from("gacha_parts").insert({ id, theme_id: tid, name: s.name, category: s.category, rarity: s.rarity, image_path: path, in_pool: true, layer_order: defaultLayerOrder(s.category) });
      if (error) { onMsg(`${ok}件登録後に失敗：${error.message}`); break; }
      ok++;
    }
    setBusy(false); if (ok === selected.length) { onMsg(`${ok}件を登録しました`); setSlots([]); } reload();
  };

  return (
    <section className="space-y-2">
      <h2 className="font-bold">スプライトシート取り込み（4列×4行・256×384）</h2>
      <div className="grid grid-cols-2 gap-2">
        <select className={field} value={tid} onChange={(e) => setThemeId(e.target.value)}>{themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <input className={field} value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="名前の接頭辞" />
      </div>
      <input type="file" accept="image/png" className="block min-h-11 w-full text-sm" onChange={(e) => load(e.target.files?.[0] ?? null)} />
      {notes.errors.map((m) => <p key={m} role="alert" className="rounded-xl bg-petal p-2 text-sm text-berry">{m}</p>)}
      {notes.warnings.map((m) => <p key={m} className="rounded-xl bg-honey p-2 text-sm">{m}</p>)}
      {slots.length > 0 && (
        <>
          <p className="text-xs">登録するマスにチェック。名前・カテゴリ・レアリティを確認してください（空マスは自動でオフ）。</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {slots.map((s, i) => (
              <div key={i} className={`card space-y-1 p-2 text-xs ${s.on ? "" : "opacity-50"}`}>
                <label className="flex items-center gap-1"><input type="checkbox" className="size-5" checked={s.on} onChange={(e) => patch(i, { on: e.target.checked })} />{i + 1}{s.cell.empty ? "（空）" : ""}</label>
                <img src={s.url} alt="" className="pixel-img mx-auto h-24 w-16" style={{ background: "repeating-conic-gradient(#fde 0 25%, #fff 0 50%) 0 0/8px 8px" }} />
                <input className={`${field} min-h-9 text-xs`} value={s.name} onChange={(e) => patch(i, { name: e.target.value })} />
                <select className={`${field} min-h-9 text-xs`} value={s.category} onChange={(e) => patch(i, { category: e.target.value as Category })}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <select className={`${field} min-h-9 text-xs`} value={s.rarity} onChange={(e) => patch(i, { rarity: e.target.value as Rarity })}>{RARITIES.map((r) => <option key={r}>{r}</option>)}</select>
              </div>
            ))}
          </div>
          <button className="btn btn-pink w-full" disabled={busy || !selected.length} onClick={register}>{busy ? "登録中…" : `${selected.length}件を登録`}</button>
        </>
      )}
    </section>
  );
}
