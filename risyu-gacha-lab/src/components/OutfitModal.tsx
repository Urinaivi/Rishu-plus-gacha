"use client";
import { useEffect, useRef, useState } from "react";

export interface OutfitRow { id: string; name: string }

/** 保存したコーデの一覧。編集ボタンで名前変更・並べ替え・削除、コーデ保存ボタンで今の着こなしを保存。 */
export function OutfitModal({ outfits, canSave, onWear, onSave, onRename, onMove, onDelete, onClose }: {
  outfits: OutfitRow[]; canSave: boolean;
  onWear: (id: string) => string | undefined; // エラー文を返すと表示して閉じない
  onSave: () => void; onRename: (id: string, name: string) => void; onMove: (id: string, dir: -1 | 1) => void; onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const d = ref.current; if (!d) return;
    d.showModal(); return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label="コーデ一覧"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-[22px] border-0 bg-transparent p-0 backdrop:bg-plum/50"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">コーデ</h2>
          <div className="flex gap-1">
            <button className="btn btn-white btn-sm" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "完了" : "編集"}</button>
            <button className="btn btn-pink btn-sm" disabled={!canSave} onClick={onSave}>コーデ保存</button>
          </div>
        </div>
        {!canSave && <p className="text-xs text-berry">未入手のアイテムを着ているため保存できません</p>}
        {msg && <p role="status" className="text-sm text-berry">{msg}</p>}
        {!outfits.length && <p className="py-4 text-center text-sm">保存したコーデはまだありません</p>}
        <ul className="space-y-2">
          {outfits.map((o, i) => (
            <li key={o.id} className="rounded-2xl border-2 border-rose px-3 py-1">
              {editing ? (
                <div className="space-y-1 py-1">
                  <p className="truncate text-sm font-bold">{o.name}</p>
                  <div className="flex gap-1">
                  <button aria-label="名前を変える" className="btn btn-white btn-sm" onClick={() => { const n = prompt("コーデの名前", o.name)?.trim(); if (n) onRename(o.id, n); }}>名前</button>
                  <button aria-label="上へ" className="btn btn-white btn-sm" disabled={i === 0} onClick={() => onMove(o.id, -1)}>▲</button>
                  <button aria-label="下へ" className="btn btn-white btn-sm" disabled={i === outfits.length - 1} onClick={() => onMove(o.id, 1)}>▼</button>
                  <button aria-label="削除" className="btn btn-white btn-sm text-berry" onClick={() => { if (confirm(`「${o.name}」を削除しますか？`)) onDelete(o.id); }}>削除</button>
                  </div>
                </div>
              ) : (
                <button className="min-h-11 min-w-0 flex-1 truncate text-left text-sm font-bold" onClick={() => { const e = onWear(o.id); if (e) setMsg(e); else onClose(); }}>{o.name}</button>
              )}
            </li>
          ))}
        </ul>
        <button className="btn btn-white w-full" onClick={onClose}>閉じる</button>
      </div>
    </dialog>
  );
}
