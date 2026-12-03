"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { imageUrlOf, useCatalog, type RawPart } from "@/lib/catalog";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { RARITIES, type Category, type Rarity } from "@/lib/gacha/engine";
import { defaultPartAdjustment, normalizePartAdjustment } from "@/lib/avatar/adjustment";
import { normalizePart } from "@/lib/sprite";
import { cellToBlob, fileToRgba } from "@/lib/spriteBrowser";
import { field, rid } from "./common";
import { PartAdjustmentEditor } from "./PartAdjustmentEditor";

type Form = { id: string; isNew: boolean; themeId: string; name: string; description: string; category: Category; rarity: Rarity; inPool: boolean; imagePath: string | null; adjustment: NonNullable<RawPart["adjustment"]> };

export function ItemsEditor({ onMsg }: { onMsg: (m: string) => void }) {
  const { themes, rawParts, reload } = useCatalog();
  const [themeId, setThemeId] = useState("");
  const [f, setF] = useState<Form | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [warn, setWarn] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string>();
  const tid = themeId || themes[0]?.id || "";
  const list = rawParts.filter((p) => p.theme_id === tid);

  useEffect(() => {
    if (!file) { setPreviewUrl(undefined); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const blank = (): Form => ({ id: `${tid}-${rid()}`, isNew: true, themeId: tid, name: "", description: "", category: "top", rarity: "N", inPool: true, imagePath: null, adjustment: defaultPartAdjustment("top") });
  const edit = (p: RawPart) => {
    setFile(null); setWarn("");
    setF({ id: p.id, isNew: false, themeId: p.theme_id, name: p.name, description: p.description ?? "", category: p.category, rarity: p.rarity, inPool: p.in_pool, imagePath: p.image_path, adjustment: normalizePartAdjustment(p.adjustment, p.category, p.name) });
  };

  const pickFile = async (fl: File | null) => {
    setFile(null); setWarn(""); if (!fl) return;
    const img = await fileToRgba(fl); const r = normalizePart(img.width, img.height, img.data);
    if (!r.ok) return onMsg(r.error!);
    setFile(fl); setWarn(r.warning ?? "");
  };
  const save = async () => {
    if (!f || !f.name.trim()) return onMsg("アイテム名を入力してください");
    let path = f.imagePath;
    if (file) {
      const img = await fileToRgba(file); const r = normalizePart(img.width, img.height, img.data);
      if (!r.ok || !r.cell) return onMsg(r.error ?? "画像を処理できません");
      path = `items/${f.id}-${Date.now()}.png`;
      const up = await sb().storage.from("parts").upload(path, await cellToBlob(r.cell), { contentType: "image/png" });
      if (up.error) return onMsg(`画像のアップロードに失敗：${up.error.message}`);
    }
    const row = { id: f.id, theme_id: f.themeId, name: f.name.trim(), description: f.description, category: f.category, rarity: f.rarity, in_pool: f.inPool, image_path: path, adjustment: f.adjustment };
    const { error } = f.isNew ? await sb().from("gacha_parts").insert(row) : await sb().from("gacha_parts").update(row).eq("id", f.id);
    if (error) return onMsg(`保存に失敗：${error.message}`);
    onMsg("アイテムを保存しました"); setF(null); setFile(null); reload();
  };
  const del = async (id: string) => {
    if (!confirm("このアイテムを削除しますか？")) return;
    const { error } = await sb().from("gacha_parts").delete().eq("id", id);
    onMsg(error ? "削除できません（所持・履歴があります）。「排出対象にする」をオフにしてください" : "削除しました"); reload();
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">アイテム</h2>
        <select className={`${field} w-auto`} value={tid} onChange={(e) => setThemeId(e.target.value)}>
          {themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          <option value="starter">スターター（初期パーツ）</option>
        </select>
        <button className="btn btn-white px-3 py-1 text-sm" disabled={!tid} onClick={() => { setFile(null); setWarn(""); setF(blank()); }}>＋ 追加</button>
      </div>
      {!list.length && <p className="card p-3 text-center text-sm">このテーマにアイテムはありません</p>}
      {list.map((p) => (
        <div key={p.id} className={`card flex items-center gap-2 p-2 text-sm ${p.in_pool ? "" : "opacity-50"}`}>
          {p.image_path ? <img src={imageUrlOf(p.image_path)} alt="" className="pixel-img h-12 w-8 bg-petal" /> : <span className="h-12 w-8 bg-petal" />}
          <div className="flex-1"><b>{p.name}</b><div className="text-xs opacity-70">{CATEGORY_LABEL[p.category]}・{p.rarity}{p.in_pool ? "" : "・排出対象外"}</div></div>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => edit(p)}>編集</button>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => del(p.id)}>削除</button>
        </div>
      ))}
      {f && (
        <div className="card space-y-2 p-3 text-sm">
          <input className={field} placeholder="アイテム名" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={field} placeholder="説明（任意）" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select className={field} value={f.category} onChange={(e) => {
              const category = e.target.value as Category;
              const anchor = defaultPartAdjustment(category, f.name);
              setF({ ...f, category, adjustment: { ...f.adjustment, anchorX: anchor.anchorX, anchorY: anchor.anchorY } });
            }}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className={field} value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value as Rarity })}>{RARITIES.map((r) => <option key={r} value={r}>{r === "SECRET" ? "SECRET（シークレット）" : r}</option>)}</select>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={f.inPool} onChange={(e) => setF({ ...f, inPool: e.target.checked })} />排出対象にする</label>
          <label className="block text-xs">画像（PNG・64×96）<input type="file" accept="image/png" className="block min-h-11 w-full" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} /></label>
          {warn && <p className="text-xs text-berry">{warn}</p>}
          <PartAdjustmentEditor category={f.category} name={f.name} src={previewUrl ?? imageUrlOf(f.imagePath)} value={f.adjustment}
            onChange={(adjustment) => setF({ ...f, adjustment })} />
          <div className="flex gap-2"><button className="btn btn-white flex-1" onClick={() => setF(null)}>閉じる</button><button className="btn btn-pink flex-1" onClick={save}>保存</button></div>
        </div>
      )}
    </section>
  );
}
