"use client";
import { useState } from "react";
import { sb } from "@/lib/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { field, fromLocalInput, toLocalInput } from "./common";
import { AdminModal } from "./AdminModal";

interface Form { id: string; isNew: boolean; name: string; description: string; kind: "event" | "permanent"; starts: string; ends: string; published: boolean; sort: number; imagePath: string | null }
const blank = (): Form => ({ id: "", isNew: true, name: "", description: "", kind: "event", starts: toLocalInput(new Date().toISOString()), ends: "", published: false, sort: 0, imagePath: null });

export function ThemesEditor({ onMsg }: { onMsg: (m: string) => void }) {
  const { themes, reload } = useCatalog();
  const [f, setF] = useState<Form | null>(null);
  const [img, setImg] = useState<File | null>(null);
  const ended = (iso: string | null) => !!iso && new Date(iso) < new Date();

  const edit = (t: (typeof themes)[number], i: number) => {
    setF({ id: t.id, isNew: false, name: t.name, description: t.description, kind: t.kind, starts: toLocalInput(t.startsAt), ends: toLocalInput(t.endsAt), published: t.published !== false, sort: i, imagePath: t.imagePath ?? null });
    setImg(null);
  };
  const save = async () => {
    if (!f) return;
    if (!/^[a-z0-9-]{2,30}$/.test(f.id)) return onMsg("IDは半角英小文字・数字・ハイフン（2〜30文字）にしてください");
    if (!f.name.trim()) return onMsg("テーマ名を入力してください");
    if (f.ends && f.starts && new Date(f.ends) <= new Date(f.starts)) return onMsg("終了日時は開始日時より後にしてください");
    let imagePath = f.imagePath;
    if (img) {
      if (!["image/png", "image/jpeg", "image/webp"].includes(img.type) || img.size > 2 * 1024 * 1024) return onMsg("メイン画像はPNG/JPEG/WebP・2MB以下にしてください");
      imagePath = `themes/${f.id}-${Date.now()}.${img.type.split("/")[1]}`;
      const up = await sb().storage.from("parts").upload(imagePath, img, { contentType: img.type });
      if (up.error) return onMsg(`画像のアップロードに失敗：${up.error.message}`);
    }
    const row = { image_url: imagePath, id: f.id, name: f.name.trim(), description: f.description, kind: f.kind, starts_at: fromLocalInput(f.starts), ends_at: fromLocalInput(f.ends), published: f.published, sort_order: f.sort };
    const { error } = f.isNew ? await sb().from("gacha_themes").insert(row) : await sb().from("gacha_themes").update(row).eq("id", f.id);
    if (error) return onMsg(`保存に失敗：${error.message}`);
    onMsg("テーマを保存しました"); setF(null); setImg(null); reload();
  };
  const del = async (id: string) => {
    if (!confirm("このシリーズを削除しますか？すべてのアイテム、所持、履歴、装備、コーデ、画像が削除され、パーツは全ユーザーから没収されます。")) return;
    const partPaths = themes.find((theme) => theme.id === id)
      ? (await sb().from("gacha_parts").select("image_path").eq("theme_id", id)).data?.map((part) => part.image_path).filter((path): path is string => !!path) ?? []
      : [];
    const { data: parts } = await sb().from("gacha_parts").select("id").eq("theme_id", id);
    let deletedParts = 0;
    for (const part of parts ?? []) {
      const { data, error } = await sb().rpc("admin_delete_part", { p_part: part.id });
      if (error) {
        onMsg(`シリーズ削除に失敗：${error.message}${error.details ? ` / ${error.details}` : ""}${error.hint ? ` / ${error.hint}` : ""}`);
        reload();
        return;
      }
      deletedParts += data?.deleted ? 1 : 0;
    }

    const themeImage = themes.find((theme) => theme.id === id)?.imagePath;
    const { error } = await sb().from("gacha_themes").delete().eq("id", id);
    if (error) {
      onMsg(`シリーズ削除に失敗：${error.message}${error.details ? ` / ${error.details}` : ""}${error.hint ? ` / ${error.hint}` : ""}`);
    } else {
      const storagePaths = [...partPaths, ...(themeImage ? [themeImage] : [])].filter((path) => path.startsWith("items/") || path.startsWith("themes/"));
      const storageError = storagePaths.length ? await sb().storage.from("parts").remove(storagePaths) : null;
      onMsg(storageError?.error ? `シリーズデータは削除しましたが、画像削除に失敗：${storageError.error.message}` : `シリーズを削除し、全ユーザーから${deletedParts}種類のパーツを没収しました`);
    }
    reload();
  };
  const lock = !!f && !f.isNew && ended(f.ends ? fromLocalInput(f.ends) : null); // 終了済みは再開催不可

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between"><h2 className="font-bold">テーマ</h2><button className="btn btn-white px-3 py-1 text-sm" onClick={() => setF(blank())}>＋ 追加</button></div>
      {themes.map((t, i) => (
        <div key={t.id} className="card flex items-center gap-2 p-2 text-sm">
          <span className="text-2xl">{t.emoji}</span>
          <div className="flex-1"><b>{t.name}</b><div className="text-xs opacity-70">{t.kind === "event" ? "イベント" : "常設"}・{t.published === false ? "非公開" : ended(t.endsAt) ? "終了" : "公開中"}</div></div>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => edit(t, i)}>編集</button>
          <button className="btn btn-white px-3 py-1 text-xs" onClick={() => del(t.id)}>削除</button>
        </div>
      ))}
      {f && (
        <AdminModal title={f.isNew ? "テーマを追加" : "テーマを編集"} onClose={() => { setF(null); setImg(null); }}>
          <input className={field} placeholder="ID（例: spring-2027）" value={f.id} disabled={!f.isNew} onChange={(e) => setF({ ...f, id: e.target.value })} />
          <input className={field} placeholder="テーマ名" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={field} placeholder="説明" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <select className={field} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Form["kind"] })}><option value="event">イベント</option><option value="permanent">常設</option></select>
          <label className="block text-xs">開始日時<input type="datetime-local" className={field} disabled={lock} value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
          <label className="block text-xs">終了日時（空欄＝無期限）<input type="datetime-local" className={field} disabled={lock} value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
          {lock && <p className="text-xs text-berry">終了済みのテーマは再開催できません（日時は変更不可）</p>}
          <label className="block text-xs">メイン画像（任意・PNG/JPEG/WebP・2MB以下。表示は常に16:9に切り抜かれるので16:9の画像がおすすめ）<input type="file" accept="image/png,image/jpeg,image/webp" className="block min-h-11 w-full" onChange={(e) => setImg(e.target.files?.[0] ?? null)} /></label>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} />公開する</label>
          <label className="block text-xs">表示順<input type="number" className={field} value={f.sort} onChange={(e) => setF({ ...f, sort: Number(e.target.value) })} /></label>
          <button className="btn btn-pink w-full" onClick={save}>保存</button>
        </AdminModal>
      )}
    </section>
  );
}
