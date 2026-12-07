# 無料で公開する手順（Vercel Hobby + Supabase Free）

1. **GitHubにpush**：このフォルダを新規リポジトリにする（`.env.local` は `.gitignore` 済み。鍵はコミットされません）。
2. **Vercelにインポート**：vercel.com → Add New → Project → リポジトリを選択（Framework: Next.js のまま）。
3. **環境変数**（Project Settings → Environment Variables）：
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   （service_role / secret キーは不要。入れないでください）
4. **Deploy** → 発行されたURLを二人に共有。
5. **Supabase側**：Authentication → URL Configuration で Site URL に本番URLを設定し、Redirect URLs に実際に使うアプリURLを追加（例：`https://your-app.vercel.app/**`）。パスワード再設定メールはアクセス中のURLへ戻るため、VercelのPreview URLで試す場合は、そのPreview URLも許可してください。
6. 公開前の確認：`docs/SETUP.md` の手順と `supabase/tests/verify.sql` をすべて通す。

## 注意
- Supabase Free は一定期間アクセスがないと一時停止されます。ダッシュボードから再開できます。
- 将来、不特定多数へ公開・販売する場合は、日本国内の現行法令（景品表示法・資金決済法等）とプラットフォーム規約を確認し、排出確率の表示などを追加してください（指示書 5-4）。
