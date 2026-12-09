"use client";
import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/supabase/auth";
import { supabaseConfigured } from "@/lib/supabase/client";
import { ThemesEditor } from "@/components/admin/ThemesEditor";
import { ItemsEditor } from "@/components/admin/ItemsEditor";
import { SpriteImport } from "@/components/admin/SpriteImport";
import { StarterEditor } from "@/components/admin/StarterEditor";

export default function CatalogAdmin() {
  const { isAdmin } = useAuth();
  const [msg, setMsg] = useState("");
  if (!supabaseConfigured) return <p className="card p-4 text-center text-sm">Supabase接続後に利用できます</p>;
  if (!isAdmin) return <p className="card p-4 text-center text-sm">管理者のみ利用できます</p>;
  return (
    <main className="space-y-6">
      <Link href="/admin" className="text-sm underline">← 管理画面へ</Link>
      <h1 className="text-xl font-bold">テーマ・アイテム管理</h1>
      {msg && <p role="status" className="sticky top-2 z-10 rounded-xl bg-petal p-2 text-center text-sm shadow">{msg}</p>}
      <ThemesEditor onMsg={setMsg} />
      <ItemsEditor onMsg={setMsg} />
      <StarterEditor onMsg={setMsg} />
      <SpriteImport onMsg={setMsg} />
    </main>
  );
}
