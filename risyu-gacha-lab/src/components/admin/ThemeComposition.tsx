"use client";
import { composition, type Share } from "@/lib/composition";
import { CATEGORY_LABEL } from "@/lib/gacha/demoData";
import type { Category, Rarity } from "@/lib/gacha/engine";

function Rows<K extends string>({ title, rows, label }: { title: string; rows: Share<K>[]; label: (key: K) => string }) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-bold">{title}</h3>
      {rows.map((row) => (
        <div key={row.key} className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-2 text-xs">
          <span>{label(row.key)}</span>
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-petal"><span className="block h-full bg-berry" style={{ width: `${row.percent}%` }} /></span>
          <span className="text-right tabular-nums">{row.count}個 {row.percent.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

/** 選択中テーマの登録アイテムの内訳（排出対象のみ。抽選の排出率とは別） */
export function ThemeComposition({ parts }: { parts: { rarity: Rarity; category: Category; in_pool: boolean }[] }) {
  const pool = parts.filter((p) => p.in_pool);
  const data = composition(pool, Object.keys(CATEGORY_LABEL) as Category[]);
  const excluded = parts.length - pool.length;
  return (
    <details className="card p-3">
      <summary className="min-h-8 cursor-pointer text-sm font-bold">内訳を見る（排出対象 {data.total}個{excluded ? `・対象外 ${excluded}個は除く` : ""}）</summary>
      {data.total ? (
        <div className="mt-2 space-y-3">
          <Rows title="レアリティの割合" rows={data.rarity} label={(key) => key} />
          <Rows title="パーツカテゴリの割合" rows={data.category} label={(key) => CATEGORY_LABEL[key]} />
          <p className="text-xs opacity-70">アイテム数の割合です。ガチャの排出率は「管理画面」の設定が使われます。</p>
        </div>
      ) : <p className="mt-2 text-xs">排出対象のアイテムがありません</p>}
    </details>
  );
}
