"use client";
import { useCallback, useEffect, useState } from "react";
import { sb, supabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/auth";
import { THEMES } from "@/lib/gacha/demoData";
import { RARITIES, ratesTotal, ratesValid, type Rarity, type RateTable } from "@/lib/gacha/engine";

interface Prof { id: string; nickname: string; role: string; coins: number; free_tens: number; pity_count: number }
type Slot = "normal" | "guaranteed";
const field = "min-h-11 rounded-xl border-2 border-rose bg-white px-3 text-sm";

export default function Admin() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState<Prof[]>([]);
  const [rates, setRates] = useState<Record<Slot, RateTable> | null>(null);
  const [msg, setMsg] = useState("");
  const [amount, setAmount] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("テスト付与");
  const [theme, setTheme] = useState(THEMES[0].id);
  const [count, setCount] = useState(1000);
  const [override, setOverride] = useState<Partial<Record<Rarity, string>>>({});
  const [stats, setStats] = useState<{ total: number; counts: Record<string, number>; pity_hits: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const u = await sb().from("profiles").select("id,nickname,role,coins,free_tens,pity_count").order("created_at");
    setUsers((u.data ?? []) as Prof[]);
    const r = await sb().from("gacha_rates").select("slot,rarity,percent");
    const t: Record<Slot, RateTable> = { normal: { N: 0, R: 0, SR: 0, SSR: 0, SECRET: 0 }, guaranteed: { N: 0, R: 0, SR: 0, SSR: 0, SECRET: 0 } };
    for (const x of r.data ?? []) t[x.slot as Slot][x.rarity as Rarity] = Number(x.percent);
    setRates(t);
  }, []);
  useEffect(() => { if (isAdmin) load(); }, [isAdmin, load]);

  if (!supabaseConfigured) return <p className="card p-4 text-center text-sm">管理画面はSupabase接続後に利用できます（デモモードでは無効）</p>;
  if (!isAdmin) return <p className="card p-4 text-center text-sm">管理者のみ利用できます</p>;

  const grant = async (id: string, n: number) => {
    if (!n) return;
    const { error } = await sb().rpc("admin_grant_coins", { p_user: id, p_amount: n, p_reason: reason });
    setMsg(error ? `付与に失敗：${error.message}` : `${n.toLocaleString()}pt を付与しました`); load();
  };
  const saveRates = async () => {
    if (!rates || !ratesValid(rates.normal) || !ratesValid(rates.guaranteed)) return;
    const rows = (["normal", "guaranteed"] as Slot[]).flatMap((slot) => RARITIES.map((rarity) => ({ slot, rarity, percent: rates[slot][rarity] })));
    const { error } = await sb().from("gacha_rates").upsert(rows);
    setMsg(error ? `保存に失敗：${error.message}` : "排出率を保存しました");
  };
  const runTest = async () => {
    setBusy(true); setStats(null);
    const ov: Record<string, number> = {};
    for (const r of RARITIES) if (override[r] !== undefined && override[r] !== "") ov[r] = Number(override[r]);
    const { data, error } = await sb().rpc("admin_test_draw", { p_theme: theme, p_count: count, p_override: Object.keys(ov).length ? ov : null });
    setBusy(false);
    if (error) setMsg(`テスト抽選に失敗：${error.message}`); else setStats(data);
  };

  return (
    <main className="space-y-5">
      <h1 className="text-xl font-bold">管理画面</h1>
      {msg && <p role="status" className="rounded-xl bg-petal p-2 text-center text-sm">{msg}</p>}

      <section className="space-y-2">
        <h2 className="font-bold">ユーザー・コイン</h2>
        <input className={`${field} w-full`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="付与理由（必須）" />
        {users.map((u) => (
          <div key={u.id} className="card space-y-2 p-3 text-sm">
            <div className="flex justify-between"><b>{u.nickname}{u.role === "admin" ? "（管理者）" : ""}</b><span>💎{u.coins.toLocaleString()}　🎟{u.free_tens}　天井{u.pity_count}/100</span></div>
            <div className="flex flex-wrap gap-2">
              {[100, 500, 1000, 10000].map((n) => <button key={n} className="btn btn-white px-3 py-1 text-sm" disabled={!reason.trim()} onClick={() => grant(u.id, n)}>+{n.toLocaleString()}</button>)}
              <input className={`${field} w-24`} inputMode="numeric" placeholder="任意" value={amount[u.id] ?? ""} onChange={(e) => setAmount({ ...amount, [u.id]: e.target.value })} />
              <button className="btn btn-pink px-3 py-1 text-sm" disabled={!reason.trim()} onClick={() => grant(u.id, parseInt(amount[u.id] ?? "", 10))}>付与</button>
            </div>
          </div>
        ))}
      </section>

      {rates && (
        <section className="space-y-2">
          <h2 className="font-bold">排出率（%）</h2>
          {(["normal", "guaranteed"] as Slot[]).map((slot) => (
            <div key={slot} className="card p-3 text-sm">
              <div className="mb-1 font-bold">{slot === "normal" ? "通常枠" : "確定枠（10連最終・R以上）"}　合計 {ratesTotal(rates[slot]).toFixed(2)}%{ratesValid(rates[slot]) ? " ✓" : " ✗ 100%にしてください"}</div>
              <div className="grid grid-cols-5 gap-1">{RARITIES.map((r) => (
                <label key={r} className="text-center text-xs">{r}<input className={`${field} w-full px-1 text-center`} inputMode="decimal" value={rates[slot][r]}
                  onChange={(e) => setRates({ ...rates, [slot]: { ...rates[slot], [r]: Number(e.target.value) || 0 } })} /></label>))}</div>
            </div>
          ))}
          <button className="btn btn-pink w-full" disabled={!ratesValid(rates.normal) || !ratesValid(rates.guaranteed)} onClick={saveRates}>排出率を保存</button>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-bold">テスト抽選（通常データに影響しません）</h2>
        <div className="grid grid-cols-2 gap-2">
          <select className={field} value={theme} onChange={(e) => setTheme(e.target.value)}>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          <select className={field} value={count} onChange={(e) => setCount(Number(e.target.value))}>{[100, 1000, 10000].map((n) => <option key={n} value={n}>{n.toLocaleString()}回</option>)}</select>
        </div>
        <p className="text-xs">一時的な排出率（空欄＝現在の設定。通常枠のみに適用）</p>
        <div className="grid grid-cols-5 gap-1">{RARITIES.map((r) => (
          <label key={r} className="text-center text-xs">{r}<input className={`${field} w-full px-1 text-center`} inputMode="decimal" value={override[r] ?? ""} onChange={(e) => setOverride({ ...override, [r]: e.target.value })} /></label>))}</div>
        <button className="btn btn-pink w-full" disabled={busy} onClick={runTest}>{busy ? "実行中…" : "テスト抽選を実行"}</button>
        {stats && (
          <div className="card p-3 text-sm">
            <div className="mb-1 font-bold">{stats.total.toLocaleString()}回　天井発動 {stats.pity_hits}回</div>
            {RARITIES.map((r) => <div key={r} className="flex justify-between"><span>{r}</span><span>{(stats.counts[r] ?? 0).toLocaleString()}（{(((stats.counts[r] ?? 0) / stats.total) * 100).toFixed(2)}%）</span></div>)}
          </div>
        )}
      </section>
      <p className="text-xs opacity-70">未実装：テーマ・アイテム編集、画像／スプライト登録、指定アイテムの強制排出。</p>
    </main>
  );
}
