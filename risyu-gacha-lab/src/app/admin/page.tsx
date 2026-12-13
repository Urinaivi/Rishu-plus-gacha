"use client";
import { Tickets } from "@/components/Ticket";
import { ticketText } from "@/lib/currency";
import { useCallback, useEffect, useState } from "react";
import { sb, supabaseConfigured } from "@/lib/supabase/client";
import { useAuth } from "@/lib/supabase/auth";
import { useCatalog } from "@/lib/catalog";
import { RARITIES, ratesTotal, ratesValid, type Rarity, type RateTable } from "@/lib/gacha/engine";
import { ThemesEditor } from "@/components/admin/ThemesEditor";
import { ItemsEditor } from "@/components/admin/ItemsEditor";
import { SpriteImport } from "@/components/admin/SpriteImport";

interface Prof { id: string; nickname: string; role: string; coins: number; pity_count: number }
type Slot = "normal" | "guaranteed";
type AdminTab = "users" | "test" | "themes" | "items";
const field = "min-h-11 rounded-xl border-2 border-rose bg-white px-3 text-sm";

export default function Admin() {
  const { isAdmin } = useAuth();
  const { themes: THEMES, rawParts } = useCatalog();
  const [users, setUsers] = useState<Prof[]>([]);
  const [rates, setRates] = useState<Record<Slot, RateTable> | null>(null);
  const [msg, setMsg] = useState("");
  const [amount, setAmount] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("テスト付与");
  const [theme, setTheme] = useState(THEMES[0]?.id ?? "");
  const [count, setCount] = useState(1000);
  const [override, setOverride] = useState<Partial<Record<Rarity, string>>>({});
  const [stats, setStats] = useState<{ total: number; counts: Record<string, number>; pity_hits: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [fMode, setFMode] = useState<"item" | "rarity">("item");
  const [fItem, setFItem] = useState("");
  const [fRarity, setFRarity] = useState<Rarity>("SSR");
  const [fCount, setFCount] = useState(1);
  const [forced, setForced] = useState<{ item_id: string; rarity: string }[] | null>(null);
  const [tab, setTab] = useState<AdminTab>("users");

  const load = useCallback(async () => {
    const u = await sb().from("profiles").select("id,nickname,role,coins,pity_count").order("created_at");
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
    setMsg(error ? `付与に失敗：${error.message}` : `${ticketText(n)}を付与しました`); load();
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

  const themeParts = rawParts.filter((p) => p.theme_id === theme);
  const force = async () => {
    setForced(null);
    const { data, error } = await sb().rpc("admin_force_draw", { p_theme: theme, p_part: fMode === "item" ? (fItem || themeParts[0]?.id) : null, p_rarity: fMode === "rarity" ? fRarity : null, p_count: fCount });
    if (error) setMsg(`強制排出に失敗：${error.message}`); else setForced(data.items);
  };
  const resetTests = async () => {
    if (!confirm("テスト抽選・強制排出の記録をすべて削除しますか？（ユーザーの実データは消えません）")) return;
    const { data, error } = await sb().rpc("admin_reset_test_data");
    setMsg(error ? `失敗：${error.message}` : `テスト記録を${data}件削除しました`);
  };
  const resetUser = async (id: string, name: string) => {
    if (!confirm(`${name}さんのガチャデータ（チケット・所持・履歴・天井・装備）を初期状態に戻します。元に戻せません。よろしいですか？`)) return;
    const { error } = await sb().rpc("admin_reset_user", { p_user: id });
    setMsg(error ? `失敗：${error.message}` : `${name}さんのデータを初期化しました`); load();
  };

  return (
    <main className="space-y-5">
      <h1 className="text-xl font-bold">管理画面</h1>
      <nav className="grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="管理タブ">
        {([
          ["users", "ユーザ・チケット"],
          ["test", "テスト"],
          ["themes", "テーマ管理"],
          ["items", "アイテム管理"],
        ] as [AdminTab, string][]).map(([key, label]) => (
          <button key={key} className={`btn px-2 py-2 text-xs ${tab === key ? "btn-pink" : "btn-white"}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>
      {msg && <p role="status" className="rounded-xl bg-petal p-2 text-center text-sm">{msg}</p>}

      {tab === "users" && (
        <section className="space-y-2">
          <h2 className="font-bold">ユーザー・チケット</h2>
          <input className={`${field} w-full`} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="付与理由（必須）" />
          {users.map((u) => (
            <div key={u.id} className="card space-y-2 p-3 text-sm">
              <div className="flex justify-between"><b>{u.nickname}{u.role === "admin" ? "（管理者）" : ""}</b><span><Tickets n={u.coins} />　天井{u.pity_count}/100</span></div>
              <div className="flex flex-wrap gap-2">
                {[100, 500, 1000, 10000].map((n) => <button key={n} className="btn btn-white px-3 py-1 text-sm" disabled={!reason.trim()} onClick={() => grant(u.id, n)}>+{n.toLocaleString()}</button>)}
                <input className={`${field} w-24`} inputMode="numeric" placeholder="任意" value={amount[u.id] ?? ""} onChange={(e) => setAmount({ ...amount, [u.id]: e.target.value })} />
                <button className="btn btn-pink px-3 py-1 text-sm" disabled={!reason.trim()} onClick={() => grant(u.id, parseInt(amount[u.id] ?? "", 10))}>付与</button>
                <button className="btn btn-white px-3 py-1 text-sm" onClick={() => resetUser(u.id, u.nickname)}>チケット・所持品・装備を初期化</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "test" && (
        <section className="space-y-2">
          <h2 className="font-bold">テスト</h2>
          {rates && (
            <div className="space-y-2">
              <h3 className="font-bold">排出率（%）</h3>
              {(["normal", "guaranteed"] as Slot[]).map((slot) => (
                <div key={slot} className="card p-3 text-sm">
                  <div className="mb-1 font-bold">{slot === "normal" ? "通常枠" : "確定枠（10連最終・R以上）"}　合計 {ratesTotal(rates[slot]).toFixed(2)}%</div>
                  <div className="grid grid-cols-5 gap-1">
                    {RARITIES.map((r) => (
                      <label key={r} className="text-center text-xs">{r}<input className={`${field} w-full px-1 text-center`} inputMode="decimal" value={rates[slot][r]} onChange={(e) => setRates({ ...rates, [slot]: { ...rates[slot], [r]: Number(e.target.value) || 0 } })} /></label>
                    ))}
                  </div>
                </div>
              ))}
              <button className="btn btn-pink w-full" disabled={!ratesValid(rates.normal) || !ratesValid(rates.guaranteed)} onClick={saveRates}>排出率を保存</button>
            </div>
          )}

          <h3 className="font-bold">テスト抽選（通常データに影響しません）</h3>
          <div className="grid grid-cols-2 gap-2">
            <select className={field} value={theme} onChange={(e) => setTheme(e.target.value)}>{THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <select className={field} value={count} onChange={(e) => setCount(Number(e.target.value))}>{[100, 1000, 10000].map((n) => <option key={n} value={n}>{n.toLocaleString()}回</option>)}</select>
          </div>
          <p className="text-xs">一時的な排出率（空欄＝現在の設定。通常枠のみに適用）</p>
          <div className="grid grid-cols-5 gap-1">
            {RARITIES.map((r) => (
              <label key={r} className="text-center text-xs">{r}<input className={`${field} w-full px-1 text-center`} inputMode="decimal" value={override[r] ?? ""} onChange={(e) => setOverride({ ...override, [r]: e.target.value })} /></label>
            ))}
          </div>
          <button className="btn btn-pink w-full" disabled={busy} onClick={runTest}>{busy ? "実行中…" : "テスト抽選を実行"}</button>
          {stats && (
            <div className="card p-3 text-sm">
              <div className="mb-1 font-bold">{stats.total.toLocaleString()}回　天井発動 {stats.pity_hits}回</div>
              {RARITIES.map((r) => (
                <div key={r} className="flex justify-between"><span>{r}</span><span>{(stats.counts[r] ?? 0).toLocaleString()}（{(((stats.counts[r] ?? 0) / stats.total) * 100).toFixed(2)}%）</span></div>
              ))}
            </div>
          )}
          <div className="card space-y-2 p-3 text-sm">
            <h3 className="font-bold">強制排出（テスト専用・通常データに影響なし）</h3>
            <div className="grid grid-cols-2 gap-2">
              <select className={field} value={fMode} onChange={(e) => setFMode(e.target.value as "item" | "rarity")}> 
                <option value="item">アイテム指定</option><option value="rarity">レアリティ指定</option>
              </select>
              <select className={field} value={fCount} onChange={(e) => setFCount(Number(e.target.value))}>{[1, 3, 10].map((n) => <option key={n} value={n}>{n}個</option>)}</select>
            </div>
            {fMode === "item" ? (
              <select className={field} value={fItem || themeParts[0]?.id || ""} onChange={(e) => setFItem(e.target.value)}>{themeParts.map((p) => <option key={p.id} value={p.id}>{p.rarity}　{p.name}</option>)}</select>
            ) : (
              <select className={field} value={fRarity} onChange={(e) => setFRarity(e.target.value as Rarity)}>{RARITIES.map((r) => <option key={r}>{r}</option>)}</select>
            )}
            <button className="btn btn-pink w-full" onClick={force}>強制排出を実行</button>
            {forced && <ul className="list-disc pl-5">{forced.map((f, i) => <li key={i}>{f.rarity}　{rawParts.find((p) => p.id === f.item_id)?.name ?? f.item_id}</li>)}</ul>}
          </div>
          <button className="btn btn-white w-full" onClick={resetTests}>テスト記録をリセット</button>
        </section>
      )}

      {tab === "themes" && <ThemesEditor onMsg={setMsg} />}
      {tab === "items" && <><ItemsEditor onMsg={setMsg} /><SpriteImport onMsg={setMsg} /></>}
    </main>
  );
}
