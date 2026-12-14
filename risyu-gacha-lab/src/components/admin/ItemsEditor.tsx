"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { sb } from "@/lib/supabase/client";
import { imageUrlOf, useCatalog, type RawPart } from "@/lib/catalog";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import { RARITIES, type Category, type Rarity } from "@/lib/gacha/engine";
import { defaultPartAdjustment, normalizePartAdjustment } from "@/lib/avatar/adjustment";
import { normalizePart } from "@/lib/sprite";
import { cellToBlob, cellToDataUrl, fileToRgba, rgbaToDataUrl } from "@/lib/spriteBrowser";
import { checkPartFile, isGifSrc } from "@/lib/image";
import { cropRgba, detectBackground, removeBackground, restoreRect, type Rect, type Rgba } from "@/lib/crop";
import { loadCrop, loadReuse, saveCrop, saveReuse } from "@/lib/cropMemory";
import { CropEditor } from "./CropEditor";
import { field, rid } from "./common";
import { PartAdjustmentEditor } from "./PartAdjustmentEditor";
import { defaultLayerOrder } from "@/lib/avatar/equipment";
import { AdminModal } from "./AdminModal";
import { ThemeComposition } from "./ThemeComposition";

type Form = { id: string; isNew: boolean; themeId: string; name: string; description: string; category: Category; rarity: Rarity; inPool: boolean; imagePath: string | null; adjustment: NonNullable<RawPart["adjustment"]>; layerOrder: number };

type Picked = { type: "png" | "gif"; body: Blob; preview: string };

const rgbHex = (c: [number, number, number]) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const hexRgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];

export function ItemsEditor({ onMsg }: { onMsg: (m: string) => void }) {
  const { themes, rawParts, reload } = useCatalog();
  const [themeId, setThemeId] = useState("");
  const [f, setF] = useState<Form | null>(null);
  const [catFilter, setCatFilter] = useState<Category | "all">("all");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "all">("all");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [warn, setWarn] = useState("");
  const [source, setSource] = useState<(Rgba & { url: string }) | null>(null); // 切り取り元（PNGのみ）
  const [cropping, setCropping] = useState(false);
  const [touched, setTouched] = useState(false); // 画像・切り取り・透過をいじった時だけ新しい画像を作る（再編集で触らなければ既存画像を保持）
  const editToken = useRef(0);
  const [cropRect, setCropRect] = useState<Rect | null>(null); // 今の画像に適用中の切り取り範囲
  const [reuseCrop, setReuseCrop] = useState(true); // 前回の切り取りを次の画像にも当てはめる
  const [bgOn, setBgOn] = useState(false), [bgTol, setBgTol] = useState(10), [bgContig, setBgContig] = useState(true);
  const [bgColor, setBgColor] = useState<[number, number, number] | null>(null); // nullなら四隅から自動判定
  useEffect(() => { setReuseCrop(loadReuse()); }, []);
  const [formError, setFormError] = useState(""); // モーダルの背後の通知は見えないため、内側に表示する
  const tid = themeId || themes[0]?.id || "";
  const themeParts = rawParts.filter((p) => p.theme_id === tid);
  const list = themeParts.filter((p) => (catFilter === "all" || p.category === catFilter) && (rarityFilter === "all" || p.rarity === rarityFilter));

  const blank = (): Form => ({ id: `${tid}-${rid()}`, isNew: true, themeId: tid, name: "", description: "", category: "top", rarity: "N", inPool: true, imagePath: null, adjustment: defaultPartAdjustment("top"), layerOrder: defaultLayerOrder("top") });
  const edit = (p: RawPart) => {
    resetPick();
    const token = ++editToken.current;
    if (p.image_path && !isGifSrc(p.image_path)) { // 登録済みの画像を読み込み直し、切り取りなどを続けられるようにする
      (async () => {
        try {
          const img = await fileToRgba(await (await fetch(imageUrlOf(p.image_path)!)).blob());
          if (editToken.current === token) setSource({ width: img.width, height: img.height, data: img.data, url: rgbaToDataUrl(img) });
        } catch { /* 読み込めなくても登録済み画像はそのまま使える */ }
      })();
    }
    setF({ id: p.id, isNew: false, themeId: p.theme_id, name: p.name, description: p.description ?? "", category: p.category, rarity: p.rarity, inPool: p.in_pool, imagePath: p.image_path, adjustment: normalizePartAdjustment(p.adjustment, p.category, p.name), layerOrder: Number.isFinite(p.layer_order) ? p.layer_order : defaultLayerOrder(p.category) });
  };

  const resetPick = () => { editToken.current++; setTouched(false); setPicked(null); setWarn(""); setFormError(""); setSource(null); setCropping(false); setCropRect(null); setBgOn(false); setBgColor(null); };
  // 背景透過後の画像（切り取りの元になる）
  const autoBg = useMemo(() => (source ? detectBackground(source) : null), [source]);
  const base = useMemo<(Rgba & { url: string }) | null>(() => {
    if (!source) return null;
    const color = bgColor ?? autoBg;
    if (!bgOn || !color) return source;
    const out = removeBackground(source, { color, tolerance: bgTol, contiguous: bgContig });
    return { ...out, url: rgbaToDataUrl(out) };
  }, [source, bgOn, bgTol, bgContig, bgColor, autoBg]);
  // 透過の設定が変わったら、切り取り済みの画像も作り直す
  useEffect(() => {
    if (!base || !touched) return;
    const t = setTimeout(() => { usePng(cropRect ? cropRgba(base, cropRect) : base).catch(() => setFormError("画像を処理できません")); }, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, cropRect, touched]);
  async function usePng(img: Rgba) {
    const r = normalizePart(img.width, img.height, img.data);
    if (!r.ok || !r.cell) return setFormError(r.error ?? "画像を処理できません");
    setFormError("");
    setPicked({ type: "png", body: await cellToBlob(r.cell), preview: cellToDataUrl(r.cell) });
    setWarn(r.warning ?? "");
  }
  const applyCrop = (rect: Rect) => {
    if (!source) return;
    const whole = rect.x === 0 && rect.y === 0 && rect.w === source.width && rect.h === source.height;
    saveCrop({ rect, width: source.width, height: source.height }); // 次の画像でも使えるよう覚えておく
    setTouched(true); setCropRect(whole ? null : rect); setCropping(false);
  };
  const pickFile = async (fl: File | null) => {
    resetPick(); if (!fl) return;
    setTouched(true);
    try {
      const info = checkPartFile(new Uint8Array(await fl.slice(0, 16).arrayBuffer()), fl.size);
      if (!info.ok) return setFormError(info.error);
      if (info.type === "gif") {
        // アニメを残すため、GIFは変換せずそのまま保存する
        const preview = await new Promise<string>((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string); reader.onerror = () => rej(reader.error);
          reader.readAsDataURL(new Blob([fl], { type: "image/gif" }));
        });
        return setPicked({ type: "gif", body: fl, preview });
      }
      const img = await fileToRgba(fl);
      setSource({ width: img.width, height: img.height, data: img.data, url: rgbaToDataUrl(img) });
      const saved = reuseCrop ? loadCrop() : null;
      if (saved) setCropRect(restoreRect(saved, img.width, img.height)); // 以降はeffectが切り取り済み画像を作る
      else await usePng(img);
    } catch {
      setFormError("画像を読み込めませんでした。別の画像で試してください");
    }
  };
  const save = async () => {
    if (!f || !f.name.trim()) return setFormError("アイテム名を入力してください");
    setFormError("");
    let path = f.imagePath;
    if (picked) {
      path = `items/${f.id}-${Date.now()}.${picked.type}`;
      const up = await sb().storage.from("parts").upload(path, picked.body, { contentType: `image/${picked.type}` });
      if (up.error) return setFormError(`画像のアップロードに失敗：${up.error.message}`);
    }
    const row = { id: f.id, theme_id: f.themeId, name: f.name.trim(), description: f.description, category: f.category, rarity: f.rarity, in_pool: f.inPool, image_path: path, adjustment: f.adjustment, layer_order: f.layerOrder };
    const { error } = f.isNew ? await sb().from("gacha_parts").insert(row) : await sb().from("gacha_parts").update(row).eq("id", f.id);
    if (error) return setFormError(`保存に失敗：${error.message}`);
    onMsg("アイテムを保存しました"); setF(null); resetPick(); reload();
  };
  const del = async (id: string) => {
    if (!confirm("このアイテムを削除しますか？所持・履歴・装備・コーデからも没収されます。")) return;
    const { data, error } = await sb().rpc("admin_delete_part", { p_part: id });
    if (!error && data?.deleted) {
      if (data.image_path) {
        const imageError = await sb().storage.from("parts").remove([data.image_path]).catch(() => null);
        if (imageError?.error) onMsg(`データは削除しましたが、画像の削除に失敗：${imageError.error.message}`); else onMsg("アイテムと画像を削除し、全ユーザーから没収しました");
      } else onMsg("アイテムを削除し、全ユーザーから没収しました");
    } else if (error) onMsg(`削除できません：${error.message}${error.details ? ` / ${error.details}` : ""}${error.hint ? ` / ${error.hint}` : ""}`);
    else onMsg("このアイテムはすでに削除されています");
    reload();
  };

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">アイテム</h2>
        <select className={`${field} w-auto`} value={tid} onChange={(e) => setThemeId(e.target.value)}>
          {themes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          <option value="starter">スターター（初期パーツ）</option>
        </select>
        <button className="btn btn-white px-3 py-1 text-sm" disabled={!tid} onClick={() => { resetPick(); setF(blank()); }}>＋ 追加</button>
      </div>
      <ThemeComposition parts={themeParts} />
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="パーツで絞り込み" className={field} value={catFilter} onChange={(e) => setCatFilter(e.target.value as Category | "all")}>
          <option value="all">全パーツ</option>
          {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="レアリティで絞り込み" className={field} value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value as Rarity | "all")}>
          <option value="all">全レアリティ</option>
          {[...RARITIES].reverse().map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      <p className="text-xs">{list.length} / {themeParts.length}件を表示</p>
      {!list.length && <p className="card p-3 text-center text-sm">{themeParts.length ? "条件に合うアイテムがありません" : "このテーマにアイテムはありません"}</p>}
      {list.map((p) => (
        <div key={p.id} className={`card flex items-center gap-2 p-2 text-sm ${p.in_pool ? "" : "opacity-50"}`}>
          {p.image_path ? <img src={imageUrlOf(p.image_path)} alt="" className="pixel-img h-12 w-12 bg-petal object-contain" /> : <span className="h-12 w-12 bg-petal" />}
          <div className="flex-1"><b>{p.name}</b><div className="text-xs opacity-70">{CATEGORY_LABEL[p.category]}・{p.rarity}・レイヤー{Number.isFinite(p.layer_order) ? p.layer_order : defaultLayerOrder(p.category)}{p.in_pool ? "" : "・排出対象外"}</div></div>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => edit(p)}>編集</button>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => del(p.id)}>削除</button>
        </div>
      ))}
      {f && (
        <AdminModal title={f.isNew ? "アイテムを追加" : "アイテムを編集"} onClose={() => { setF(null); resetPick(); }}>
          <input className={field} placeholder="アイテム名" value={f.name} onChange={(e) => {
            const name = e.target.value;
            const oldAnchor = defaultPartAdjustment(f.category, f.name);
            const nextAnchor = defaultPartAdjustment(f.category, name);
            const usesDefaultAnchor = f.adjustment.anchorX === oldAnchor.anchorX && f.adjustment.anchorY === oldAnchor.anchorY;
            setF({
              ...f, name,
              adjustment: usesDefaultAnchor
                ? { ...f.adjustment, anchorX: nextAnchor.anchorX, anchorY: nextAnchor.anchorY }
                : f.adjustment,
            });
          }} />
          <input className={field} placeholder="説明（任意）" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select className={field} value={f.category} onChange={(e) => {
              const category = e.target.value as Category;
              const anchor = defaultPartAdjustment(category, f.name);
              setF({ ...f, category, layerOrder: defaultLayerOrder(category), adjustment: { ...f.adjustment, anchorX: anchor.anchorX, anchorY: anchor.anchorY } });
            }}>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <select className={field} value={f.rarity} onChange={(e) => setF({ ...f, rarity: e.target.value as Rarity })}>{RARITIES.map((r) => <option key={r} value={r}>{r === "SECRET" ? "SECRET（シークレット）" : r}</option>)}</select>
          </div>
          <label className="block text-xs">
            レイヤー位置（値が小さいほど背面）
            <div className="mt-1 grid grid-cols-[1fr_100px] gap-2">
              <input type="range" min={0} max={200} step={1} value={f.layerOrder}
                onChange={(e) => setF({ ...f, layerOrder: e.target.valueAsNumber })} />
              <input type="number" className={`${field} w-full px-2 text-right`} min={0} max={200} step={1} value={f.layerOrder}
                onChange={(e) => setF({ ...f, layerOrder: Math.max(0, Math.min(200, e.target.valueAsNumber || 0)) })} />
            </div>
            <span className="opacity-70">既定：後ろ髪10／ボディ20／頬30／口40／目50／前髪60／シューズ65／ワンピース70／トップス80／ボトムス90／ヘアアクセ105／アクセ110</span>
          </label>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={f.inPool} onChange={(e) => setF({ ...f, inPool: e.target.checked })} />排出対象にする</label>
          <label className="block text-xs">画像（PNG：20MBまで／GIF：2MBまで）<input type="file" accept="image/png,image/gif" className="block min-h-11 w-full" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} /></label>
          {warn && <p className="text-xs text-berry">{warn}</p>}
          {source && base && (
            <div className="space-y-2 rounded-xl bg-petal p-2 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={reuseCrop} onChange={(e) => { setReuseCrop(e.target.checked); saveReuse(e.target.checked); }} />次の画像にも前回の切り取りを使う</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={bgOn} onChange={(e) => { setTouched(true); setBgOn(e.target.checked); }} />背景を透明にする（四隅の色を消す）</label>
              {bgOn && (
                <div className="space-y-1 pl-7">
                  <label className="flex items-center gap-2">消す色
                    <input type="color" aria-label="消す背景色" value={rgbHex(bgColor ?? autoBg ?? [255, 255, 255])} onChange={(e) => { setTouched(true); setBgColor(hexRgb(e.target.value)); }} />
                    {bgColor && <button type="button" className="underline" onClick={() => { setTouched(true); setBgColor(null); }}>自動に戻す</button>}
                  </label>
                  <label className="block">近い色もどれだけ消すか：{bgTol}<input type="range" min={0} max={60} value={bgTol} className="w-full" onChange={(e) => { setTouched(true); setBgTol(e.currentTarget.valueAsNumber); }} /></label>
                  <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={bgContig} onChange={(e) => { setTouched(true); setBgContig(e.target.checked); }} />外側とつながった部分だけ消す（目の白などを残す）</label>
                </div>
              )}
              {!cropping && <button type="button" className="btn btn-white w-full px-3 py-1 text-sm" onClick={() => setCropping(true)}>✂ 画像を切り取る{cropRect ? `（現在 ${cropRect.w}×${cropRect.h}）` : ""}</button>}
            </div>
          )}
          {source && base && cropping && <CropEditor url={base.url} width={base.width} height={base.height} initial={cropRect ?? undefined} onApply={applyCrop} onCancel={() => setCropping(false)} />}
          <PartAdjustmentEditor category={f.category} name={f.name} src={picked?.preview ?? imageUrlOf(f.imagePath)} value={f.adjustment}
            onChange={(adjustment) => setF({ ...f, adjustment })} />
          {formError && <p role="alert" className="rounded-xl bg-petal p-2 text-sm text-berry">{formError}</p>}
          <button className="btn btn-pink w-full" onClick={save}>保存</button>
        </AdminModal>
      )}
    </section>
  );
}
