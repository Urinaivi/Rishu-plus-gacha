"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Loading } from "@/components/Loading";
import { sb, supabaseConfigured } from "./client";

interface Auth { userId: string | null; isAdmin: boolean; signOut: () => void }
const Ctx = createContext<Auth>({ userId: null, isAdmin: false, signOut: () => {} });
export const useAuth = () => useContext(Ctx);

const field = "min-h-12 w-full rounded-2xl border-2 border-rose bg-white px-4 text-base";

function PasswordResetRequest({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      if (!error) { setSent(true); return; }
      const message = error.message.toLowerCase();
      if (message.includes("redirect") || message.includes("url") || message.includes("path")) {
        setErr(`戻り先URLがSupabaseに許可されていません。Authentication > URL Configuration > Redirect URLsに ${window.location.origin}/** を追加してください`);
      } else if (error.status === 429) {
        setErr("メール送信回数の上限に達しました。時間をおいてから再度お試しください");
      } else if (typeof error.status === "number" && error.status >= 500) {
        setErr("Supabaseからメールを送信できません。SupabaseのAuthログとメール送信設定を確認してください");
      } else {
        setErr(`Supabase認証APIが送信を拒否しました（HTTP ${error.status}）。メールアドレスとSupabase設定を確認してください`);
      }
    } catch {
      setErr("Supabase APIへ接続できません。ネットワーク、Supabase URL、Publishable keyを確認してください");
    }
    finally { setBusy(false); }
  };
  return (
    <main className="space-y-4 pt-8 text-center">
      <h1 className="font-pixel text-2xl text-berry">パスワード再設定</h1>
      {sent ? <p role="status" className="text-sm">アカウントがある場合、再設定用メールを送信しました。メール内のリンクを開いてください。</p> : (
        <div className="card space-y-3 p-5">
          <p className="text-sm">登録したメールアドレスを入力してください。</p>
          <input className={field} type="email" autoComplete="username" placeholder="メールアドレス" value={email} onChange={(e) => setEmail(e.target.value)} />
          {err && <p role="alert" className="text-sm text-berry">{err}</p>}
          <button className="btn btn-pink w-full" disabled={busy || !email} onClick={submit}>{busy ? "送信中…" : "再設定メールを送る"}</button>
        </div>
      )}
      <button className="text-sm underline" onClick={onBack}>ログインに戻る</button>
    </main>
  );
}

function PasswordRecoveryForm({ onContinue }: { onContinue: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (password !== confirm) { setErr("確認用パスワードが一致しません"); return; }
    setBusy(true); setErr("");
    try {
      const { error } = await sb().auth.updateUser({ password });
      if (error) setErr("パスワードを更新できませんでした。リンクの有効期限と入力内容を確認してください");
      else setDone(true);
    } catch { setErr("パスワードを更新できませんでした。通信を確認してください"); }
    finally { setBusy(false); }
  };
  return (
    <main className="space-y-4 pt-8 text-center">
      <h1 className="font-pixel text-2xl text-berry">新しいパスワード</h1>
      {done ? <div className="card space-y-3 p-5"><p role="status" className="text-sm">パスワードを更新しました。</p><button className="btn btn-pink w-full" onClick={onContinue}>アプリに戻る</button></div> : (
        <div className="card space-y-3 p-5">
          <input className={field} type="password" autoComplete="new-password" placeholder="新しいパスワード" value={password} onChange={(e) => setPassword(e.target.value)} />
          <input className={field} type="password" autoComplete="new-password" placeholder="新しいパスワード（確認）" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {err && <p role="alert" className="text-sm text-berry">{err}</p>}
          <button className="btn btn-pink w-full" disabled={busy || !password || !confirm} onClick={submit}>{busy ? "更新中…" : "パスワードを更新"}</button>
        </div>
      )}
    </main>
  );
}

function LoginForm() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (error) setErr(error.message.includes("Invalid login") ? "メールアドレスかパスワードが違います" : "ログインできませんでした。通信を確認してください");
    } catch { setErr("ログインできませんでした。通信を確認してください"); }
    finally { setBusy(false); }
  };
  if (resetMode) return <PasswordResetRequest onBack={() => setResetMode(false)} />;
  return (
    <main className="space-y-4 pt-8 text-center">
      <h1 className="mx-auto max-w-[260px]"><img src="/ui/title.png" alt="Risyu+ ガチャ" className="mx-auto w-full" /></h1>
      <p className="text-sm">管理者から受け取ったアカウントでログインしてください</p>
      <div className="card space-y-3 p-5">
        <input className={field} type="email" autoComplete="username" placeholder="メールアドレス" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={field} type="password" autoComplete="current-password" placeholder="パスワード" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
        {err && <p role="alert" className="text-sm text-berry">{err}</p>}
        <button className="btn btn-pink w-full" disabled={busy || !email || !password} onClick={submit}>ログイン</button>
        <button className="text-sm underline" onClick={() => setResetMode(true)}>パスワードを忘れた場合</button>
      </div>
    </main>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    let unsubscribe = () => {};
    try {
      const auth = sb().auth;
      const { data } = auth.onAuthStateChange((event, s) => {
        if (!active) return;
        setSession(s);
        if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      });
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
  if (session === undefined) return <Loading />;
  if (!session) return <LoginForm />;
  if (passwordRecovery) return <PasswordRecoveryForm onContinue={() => setPasswordRecovery(false)} />;
  return <Ctx.Provider value={{ userId: uid, isAdmin, signOut: () => sb().auth.signOut() }}>{children}</Ctx.Provider>;
}
