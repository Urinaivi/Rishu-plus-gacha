# Supabase セットアップ手順

1. **SQLを実行**：Supabase ダッシュボード → SQL Editor で、次の順に実行
   `supabase/migrations/0001_schema.sql` → `0002_functions.sql` → `0003_seed.sql`
   （0003のスターターパーツが、後で作るアカウントの初期所持に使われます。アカウント作成より先に実行してください）
2. **新規登録を閉じる**：Authentication → Sign In / Providers → Email で「Allow new users to sign up」をオフ
   （メール確認は、管理者が作成時に自動確認するので不要）
3. **二人分のアカウント作成**：Authentication → Users → Add user → Create new user
   メール・パスワードを入力し「Auto Confirm User」をオン。User Metadata に `{"nickname":"りしゅ"}` のように入れるとニックネームになります。
4. **管理者を指定**（SQL Editor）：
   `update profiles set role = 'admin' where id = (select id from auth.users where email = '管理者のメール');`
5. **環境変数**：`.env.local`（Vercelでは Project Settings → Environment Variables）に
   `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` を設定。
6. `npm install && npm run dev` → ログイン → 管理画面でコインを付与して動作確認。

注意：`strawberry`テーマは2026-12-31で開催終了になります（終了後は引けません）。`gacha_themes.ends_at` を更新してください。
