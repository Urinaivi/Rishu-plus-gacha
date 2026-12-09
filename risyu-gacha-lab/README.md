# Risyu+ Gacha Lab

Risyu+本体から完全に独立したガチャ・着せ替え体験サイト。

## 起動
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 抽選エンジン・ストア・パーツ調整・レイヤーの単体テスト(27件)
- 実機検証：`supabase/tests/verify.sql`（SQL Editorで実行）と `docs/TEST_CHECKLIST.md`
```
Supabase未設定ならデモモードで動作します（データはブラウザlocalStorage、端末間共有なし）。

## 構成
- `src/lib/gacha/engine.ts` 抽選エンジン（DB非依存の純関数。本体移植用）
- `src/lib/demo/store.ts` デモ用状態管理（チケット・無料枠・冪等性・履歴）
- `src/lib/gacha/demoData.ts` 仮テーマ・仮アイテム（`imageUrl`を入れると正式素材に差し替わる）
- `public/avatar/base_body.png` 共通ボディ(64×96)
- `src/lib/avatar/equipment.ts` 装備・レイヤー順ロジック（純関数）
- `src/lib/avatar/adjustment.ts` パーツ単位の基準点・最近傍変換
- `public/parts/` 仮パーツ画像(64×96)。`scripts/gen_placeholders.py`で再生成
- `supabase/migrations/0001_init.sql` DBスキーマ + RLS

## 公開
GitHubへpush → Vercel(Hobby)でImport → 環境変数を設定。

### 友人限定でスマホ共有する
1. Supabaseで `supabase/migrations/` のSQLを番号順に適用し、VercelのProject Settings → Environment Variablesに `.env.example` の `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` を設定して再デプロイします。`SUPABASE_SERVICE_ROLE_KEY`は設定・共有しないでください。
2. SupabaseのAuthentication設定で一般ユーザーの新規登録を無効にします。
3. SupabaseのAuthentication → Usersから友人のメールアドレスとパスワードでユーザーを作成します。DBトリガーが一般ユーザー用プロフィールと初期装備を作成します。
4. VercelのデプロイURLと、その友人用ログイン情報を本人にだけ伝えます。開いたURLでログインすれば、スマホでも同じアカウントの所持品・コイン・着せ替えが使えます。
5. 2人で利用する場合、`0015_partner_avatar_realtime.sql` まで適用すると、ホームに相手の保存済みアバターが表示され、着せ替えの保存が相手の画面にもリアルタイム反映されます。共有されるのはアバター装備データのみです。

Supabase環境変数のない本番ビルドはデモ画面を表示せず、設定案内で停止します。ローカルで一時的に同じWi-Fiの友人へ見せる場合は `npm run dev -- --hostname 0.0.0.0` を起動し、PCのLAN内IPアドレスと`:3000`をスマホで開きます（同じWi-Fiが必要です）。

## 管理画面（Supabase接続時・管理者のみ）
- `/admin`：チケット付与、排出率（合計100%でないと保存不可）、テスト抽選
- `/admin/catalog`：テーマ・アイテムの追加/編集/削除、画像登録(64×96 PNG)、スプライトシート(256×384)の4×4自動分割・プレビュー・一括登録。アイテム編集ではパーツごとの倍率・位置・基準点を調整し、ボディ合成プレビューを確認して保存できます（元画像は変更しません）
- 画像は Storage の専用バケット `parts` に保存。`src/lib/sprite.ts` が規格チェックと切り出しを担当
- 既存Supabase環境では `supabase/migrations/0008_part_adjustments.sql` を適用して調整値の保存列を追加
- レイヤー順を管理する場合は `supabase/migrations/0009_part_layer_order.sql` を適用してください。数値が小さいほど背面です

- パーツ画像はPNGとGIF（2MB・1024×1024まで。アニメーションはそのまま表示）に対応。スプライトシートはPNGのみ
- 初期アバターの設定とシューズのレイヤー変更には `supabase/migrations/0016_shoes_layer_and_default_avatar.sql` を適用してください

- ダブりのポイント変換には `supabase/migrations/0017_duplicate_points.sql` を適用してください（N10／R20／SR50／SSR200／SECRET500チケット）

## 演出・アルバム
- `src/lib/fx.ts`：レアリティ別の演出設定（N〜SECRET。SSRは全画面フラッシュ、SECRETは虹・専用バナー）
- `src/components/GachaResult.tsx`：1個ずつ開封→全結果一覧、いつでもスキップ可。`prefers-reduced-motion`では動きを抑制
- `src/lib/album.ts`：結果画像をアプリ内canvasで生成して保存。本番は非公開バケット`albums`（本人のみ）、デモはlocalStorage（最大20件）
