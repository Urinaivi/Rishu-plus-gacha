"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/supabase/auth";
import { sb, supabaseConfigured } from "@/lib/supabase/client";
import { useCatalog } from "@/lib/catalog";
import { ThemesEditor } from "@/components/admin/ThemesEditor";
import { ItemsEditor } from "@/components/admin/ItemsEditor";
import { SpriteImport } from "@/components/admin/SpriteImport";

export default function CatalogAdmin() {
  const { isAdmin } = useAuth();
  const { rawParts, reload } = useCatalog();
  const [msg, setMsg] = useState("");
  const restoreSeedParts = async () => {
    if (!confirm("正式なシードパーツを不足分だけ復元しますか？テスト追加パーツは削除しません。")) return;
    const { data, error } = await sb().rpc("admin_restore_seed_parts");
    setMsg(error ? `復元に失敗：${error.message}${error.details ? ` / ${error.details}` : ""}${error.hint ? ` / ${error.hint}` : ""}` : `正式パーツを復元しました（排出対象${data}種）`);
    reload();
  };

  const resetTestParts = async () => {
    if (!confirm("管理画面でテスト追加したランダムIDのパーツと画像をすべて削除しますか？シード済みの正式パーツは残ります。")) return;
    const imagePaths = rawParts
      .filter((part) => part.image_path?.startsWith("items/") || /^[^-]+-[0-9a-f]{8}$/.test(part.id))
      .map((part) => part.image_path)
      .filter((path): path is string => !!path);
    const { data, error } = await sb().rpc("admin_reset_test_parts");
    if (error) {
      setMsg(`削除に失敗：${error.message}${error.details ? ` / ${error.details}` : ""}${error.hint ? ` / ${error.hint}` : ""}`);
    } else {
      const storageError = imagePaths.length ? await sb().storage.from("parts").remove(imagePaths) : null;
      setMsg(storageError?.error ? `データは削除しましたが、画像の削除に失敗：${storageError.error.message}` : `テストパーツを${data}件削除し、全ユーザーから没収しました`);
    }
    reload();
  };
  if (!supabaseConfigured) return <p className="card p-4 text-center text-sm">Supabase接続後に利用できます</p>;
  if (!isAdmin) return <p className="card p-4 text-center text-sm">管理者のみ利用できます</p>;
  return (
    <main className="space-y-6">
      <Link href="/admin" className="text-sm underline">← 管理画面へ</Link>
      <h1 className="text-xl font-bold">テーマ・アイテム管理</h1>
      {msg && <p role="status" className="sticky top-2 z-10 rounded-xl bg-petal p-2 text-center text-sm shadow">{msg}</p>}
      <div className="grid grid-cols-1 gap-2">
        <button className="btn btn-pink w-full" onClick={restoreSeedParts}>正式パーツを復元</button>
        <button className="btn btn-white w-full" onClick={resetTestParts}>テスト追加パーツをすべて削除</button>
      </div>
      <ThemesEditor onMsg={setMsg} />
      <ItemsEditor onMsg={setMsg} />
      <SpriteImport onMsg={setMsg} />
    </main>
  );
}
