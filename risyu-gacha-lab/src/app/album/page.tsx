"use client";
import { useState } from "react";
import Link from "next/link";
import { useAlbum, type AlbumEntry } from "@/lib/album";
import { Loading } from "@/components/Loading";

export default function AlbumPage() {
  const { list, remove } = useAlbum();
  const [open, setOpen] = useState<AlbumEntry | null>(null);
  if (!list) return <Loading />;
  const label = (e: AlbumEntry) => `${e.meta.themeName}・${e.meta.count === 10 ? "10連" : "1回"}・${new Date(e.meta.at).toLocaleString("ja-JP")}`;
  return (
    <main className="space-y-3">
      <h1 className="text-xl font-bold">アルバム</h1>
      {!list.length && <p className="card p-4 text-center text-sm">まだ保存された結果がありません。ガチャの結果画面で「アルバムに保存」を押してください。<br /><Link href="/gacha" className="underline">ガチャへ</Link></p>}
      <div className="grid grid-cols-2 gap-3">
        {list.map((e) => (
          <button key={e.id} onClick={() => setOpen(e)} className="card overflow-hidden text-left">
            <img src={e.url} alt={label(e)} className="pixel-img w-full" /><p className="p-2 text-[11px]">{label(e)}</p>
          </button>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex flex-col items-center gap-3 overflow-y-auto bg-plum/60 p-4" role="dialog" aria-modal="true">
          <img src={open.url} alt={label(open)} className="pixel-img max-w-full rounded-2xl" />
          <div className="flex gap-2">
            <a className="btn btn-pink" href={open.url} download={`gacha-${open.id.slice(0, 8)}.png`}>画像を保存</a>
            <button className="btn btn-white" onClick={async () => { if (confirm("このアルバムを削除しますか？")) { await remove(open.id); setOpen(null); } }}>削除</button>
            <button className="btn btn-white" onClick={() => setOpen(null)}>閉じる</button>
          </div>
        </div>
      )}
    </main>
  );
}
