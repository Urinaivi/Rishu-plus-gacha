"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { sb, supabaseConfigured } from "./client";

interface Auth { userId: string | null; isAdmin: boolean; signOut: () => void }
const Ctx = createContext<Auth>({ userId: null, isAdmin: false, signOut: () => {} });
export const useAuth = () => useContext(Ctx);

function LoginForm() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr("");
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setErr(error.message.includes("Invalid login") ? "メールアドレスかパスワードが違います" : "ログインできませんでした。通信を確認してください");
  };
  const field = "min-h-12 w-full rounded-2xl border-2 border-rose bg-white px-4 text-base";
  return (
    <main className="space-y-4 pt-8 text-center">
      <h1 className="font-pixel text-3xl text-berry">Risyu+ Gacha Lab</h1>
      <p className="text-sm">管理者から受け取ったアカウントでログインしてください</p>
      <div className="card space-y-3 p-5">
        <input className={field} type="email" autoComplete="username" placeholder="メールアドレス" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={field} type="password" autoComplete="current-password" placeholder="パスワード" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        {err && <p role="alert" className="text-sm text-berry">{err}</p>}
        <button className="btn btn-pink w-full" disabled={busy || !email || !password} onClick={submit}>ログイン</button>
      </div>
    </main>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState(false);
  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    let unsubscribe = () => {};
    try {
      const auth = sb().auth;
      const { data } = auth.onAuthStateChange((_e, s) => { if (active) setSession(s); });
      unsubscribe = () => data.subscription.unsubscribe();
      auth.getSession().then(({ data }) => {
        if (active) setSession(data.session);
      }).catch(() => {
        if (active) { setAuthError(true); setSession(null); }
      });
    } catch {
      setAuthError(true);
      setSession(null);
    }
    return () => { active = false; unsubscribe(); };
  }, []);
  const uid = session?.user.id ?? null;
  useEffect(() => {
    if (!uid) { setIsAdmin(false); return; }
    try {
      sb().from("profiles").select("role").eq("id", uid).maybeSingle()
        .then(({ data }) => setIsAdmin(data?.role === "admin"), () => setIsAdmin(false)); // 表示用。実際の権限はDB(RLS/RPC)が検証
    } catch { setIsAdmin(false); }
  }, [uid]);
  if (!supabaseConfigured) {
    if (process.env.NODE_ENV === "production") {
      return (
        <main className="card space-y-2 p-5 text-center">
          <h1 className="font-bold">ログイン設定が必要です</h1>
          <p className="text-sm">Supabaseの環境変数を設定してから、アプリを再デプロイしてください。</p>
        </main>
      );
    }
    return <>{children}</>;
  }
  if (authError) return <main className="card space-y-2 p-5 text-center"><h1 className="font-bold">ログインサービスに接続できません</h1><p className="text-sm">環境変数と通信状態を確認して、ページを再読み込みしてください。</p></main>;
  if (session === undefined) return <p className="p-8 text-center">読み込み中…</p>;
  if (!session) return <LoginForm />;
  return <Ctx.Provider value={{ userId: uid, isAdmin, signOut: () => sb().auth.signOut() }}>{children}</Ctx.Provider>;
}
