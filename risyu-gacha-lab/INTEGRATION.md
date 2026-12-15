# Risyu+ Gacha Lab → Risyu+ 統合ガイド

このファイルは、単体で完成した「Risyu+ Gacha Lab」を Risyu+ 本体に機能として組み込むための引き継ぎ資料です。
Risyu+ 側の開発チャットに、このファイルと下の「依頼プロンプト」を渡してください。

- リポジトリ: `Urinaivi/Rishu-plus-gacha`、アプリはサブフォルダ `risyu-gacha-lab`
- 真実のソース: `supabase/migrations/0001〜0018`（SQL）と `src/`（コード）。この文書と食い違えばコード・SQLが正。

---

## 0. 決定済みの方針（ユーザー確認済み）

| 項目 | 決定 |
|---|---|
| Vercel | **Risyu+ のプロジェクトに統一**（ガチャ単体の Vercel プロジェクトは廃止） |
| Supabase | **Risyu+ のプロジェクトを使う**（ガチャ単体の Supabase は廃止） |
| 既存データ | **テストプレイのデータはすべて破棄。ゼロから開始**（データ移行は不要） |
| 認証 | **Risyu+ の認証（ニックネーム＋パスワードの独自認証）に合わせる**。ガチャ側の Supabase Auth は使わない |
| 既存機能 | Risyu+ の既存機能は削除・破壊しない |

→ ガチャ側の `auth.users` / `auth.uid()` / `handle_new_user` トリガー / `profiles` テーブルに依存した部分は、すべて Risyu+ の認証・ユーザーモデルに置き換えます（第4章）。

---

## 1. ガチャ機能の概要

スマホ優先のきせかえガチャゲーム。2人（Risyu+ の管理者ユーザーとパートナー）で使う前提。

画面（ルート）:
| ルート | 内容 |
|---|---|
| `/` | ホーム。自分とパートナーのアバター並び（自分が右）。パートナーの着せ替えは Realtime で反映 |
| `/gacha` | ガチャ。テーマ選択、1回/10連、天井ゲージ、チケット枚数、ガチャ内お試し着せ替え（そのテーマのパーツのみ）、結果演出、「もう一度引く」モーダル |
| `/dress` | 着せ替え（所持アイテムのみ。お試し不可）、コーデ保存/編集/並べ替え/削除（OutfitModal）、ワンピとトップス/ボトムスの排他、アクセサリーは着用順でレイヤー、未保存で離脱時に確認 |
| `/dex` | 図鑑 |
| `/history` | ガチャ履歴（直近100件） |
| `/album` | アルバム（アバター画像の保存） |
| `/admin` | 管理: チケット付与、ユーザー初期化、テスト排出、強制排出、レート編集 など |
| `/admin/catalog` | 管理: テーマ・パーツの登録/編集、画像切り抜き、背景透過、位置調整、スプライト取り込み、初期アバター設定、テーマ別構成比 |

管理者機能の主なもの: パーツ画像の切り抜き（比率自由・ズーム・前回設定記憶・背景透過）、GIF対応パーツ、パーツ位置調整、テーマ表紙（16:9固定）、スターターアイテム編集、初期アバター（デフォルト装備）設定、レアリティ/カテゴリ絞り込み、テーマ別レアリティ・カテゴリ割合表示、チケット・所持品・装備の初期化。

通貨は「**チケット**」（`src/lib/currency.ts`、表示は `Ticket.tsx`）。内部カラム名は `coins` のまま。

デモモード: Supabase の環境変数が無いと localStorage で動く（`src/lib/demo/`）。統合後は不要なら削除してよい。

---

## 2. 技術スタック

- Next.js 15 (App Router) / React 19 / TypeScript / Tailwind CSS 3.4
- `@supabase/supabase-js` 2.x（クライアントのみ。サーバー用APIルートは無い）
- 環境変数: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` のみ。**service_role / secret キーをクライアントに置かないこと**
- テスト: `npm test`（`scripts/test.mjs`、51件）/ `npx tsc --noEmit`
- ※ Risyu+ 側の Next.js / React / Tailwind のバージョンが異なる場合は、先に揃え方（どちらに合わせるか）を調査・報告してから進めること

### コード配置（`risyu-gacha-lab/`）
- `src/app/` … 上記ルート
- `src/components/` … Avatar, DrawModal, GachaResult, HomeReturn, ItemTile, Loading, ModeBanner, Nav, OutfitModal, PityGauge, Ticket。`admin/` に AdminModal, CoverImageField, CropEditor, ItemsEditor, PartAdjustmentEditor, SpriteImport, StarterEditor, ThemeComposition, ThemesEditor, common.ts
- `src/lib/` … album, catalog.tsx(`useCatalog`,`imageUrlOf`), composition, crop, cropMemory, currency, dirty, fx, image, sprite, spriteBrowser
  - `avatar/` adjustment, equipment
  - `demo/` store, useGame（ゲーム状態フックの本体。Supabase/デモ両対応）
  - `gacha/` demoData, engine（ルール定数）
  - `supabase/` **auth.tsx（`AuthGate`/`useAuth` → `{userId,isAdmin,signOut}`）**, client.ts(`sb()`), remote.ts（全クエリ/RPC呼び出し）
- `public/` … avatar(`base_body.png`), icons, parts, ui(`title.png`等), apple-touch-icon.png
- `docs/` DEPLOY.md, SETUP.md, TEST_CHECKLIST.md（単体運用向け。統合後は陳腐化）

---

## 3. データベース（Supabase / PostgreSQL）

### 3.1 型
- `rarity`: N, R, SR, SSR, SECRET
- `part_category`: back_hair, front_hair, eyes, mouth, cheek, top, bottom, onepiece, shoes, hair_acc, acc

### 3.2 テーブル
| テーブル | 役割 | ユーザー依存 |
|---|---|---|
| `profiles` | id→auth.users, nickname, role(user/admin), **coins**, **pity_count(0–99, 全テーマ共通)** | ◎ ガチャ残高と天井を持つ。Risyu+ のユーザーに置換が必要 |
| `gacha_themes` | テーマ（公開期間 starts_at/ends_at、published、表紙、sort） | なし（共有マスタ） |
| `gacha_parts` | パーツ（theme_id, category, rarity, image, in_pool, adjustment jsonb, layer_order） | なし |
| `gacha_rates` | 排出率（slot=normal/guaranteed × rarity、合計100を `check_rates_sum` で検証） | なし |
| `point_ledger` | チケット増減履歴（reason: draw_single/draw_ten/duplicate_bonus/admin 等） | ◎ user_id |
| `draw_requests` | 冪等性（(user_id, request_id) → 結果JSON） | ◎ |
| `draw_history` | 排出履歴（直近100件に自動削除） | ◎ |
| `user_items` | 所持品（user_id, part_id, count） | ◎ |
| `avatar_equipment` | 現在の装備（**認証済み全員が読める**＝パートナーのアバター表示用。Realtime publication に追加済み） | ◎ |
| `avatar_outfits` | 保存コーデ（`sort_order` は 0018 で追加。無くてもコードはフォールバック） | ◎ |
| `albums` | アルバム記録 | ◎ |
| `test_draw_history` | 管理者のテスト排出ログ | ◎ |
| `avatar_defaults` | 初期アバター（デフォルト装備）設定 | なし |

### 3.3 関数 / RPC
- 内部: `is_admin()`, `rand01`, `pick_rarity(theme, slot, min)`, `pick_part(theme, rarity)`, `default_equipment()`, `duplicate_points(rarity)`, `check_rates_sum`
- ゲーム: **`draw_gacha(p_request_id uuid, p_theme text, p_count int)`**（security definer。`auth.uid()` で本人を決め、残高チェック→排出→所持品/履歴/台帳更新→冪等結果保存を1トランザクションで実施。クライアントに抽選を任せない設計）
- 管理: `admin_grant_coins`, `admin_test_draw`, `admin_force_draw`, `admin_reset_test_data`, `admin_reset_user`, `admin_delete_part`, `admin_delete_theme`, `admin_reset_test_parts`, `admin_set_default_equipment`
- トリガー: `handle_new_user`（auth.users 作成時に profile・スターター所持品・デフォルト装備を作成）← **Risyu+ では使えない。第4章参照**

### 3.4 RLS
- 方針: 自分の行のみ読み書き（`auth.uid() = user_id`）、マスタ系は認証済み全員が読み、管理者（`is_admin()`）のみ書き込み。`avatar_equipment` のみ全員 SELECT 可。
- 直接の残高更新はクライアントに許さず、RPC（security definer）経由のみ。`revoke all ... from public, anon; grant execute ... to authenticated;` を各RPCに付けている。
- **統合後は `auth.uid()` が使えない前提で全面的に書き直しが必要**（第4章）。

### 3.5 Storage
- `parts` バケット: 公開読み取り、書き込みは管理者のみ（パーツ・表紙画像）
- `albums` バケット: 非公開、ユーザー別フォルダ、署名付きURLで表示

### 3.6 Realtime
- ホーム画面が `channel("partner-avatar:<userId>")` で `avatar_equipment` の postgres_changes を購読し、パートナーの着せ替えを即時反映。統合先で対象の行フィルタ（パートナーのuser_id）を新ユーザーIDに合わせること。

---

## 4. 統合で必ず発生する作業（認証をRisyu+に合わせる）

### 4.1 最大の論点: ユーザーIDと権限
ガチャは Supabase Auth（メール/パスワード等）前提で、DB側が `auth.uid()` で本人確認しています。Risyu+ は「ニックネーム＋パスワード」の独自認証なので、**まず Risyu+ 側の実装を調査**し、次のどれかを選びます（調査結果を報告してから決めること）。

- **A. Risyu+ が内部で Supabase Auth を使っている（ダミーメール等）場合**: `auth.uid()` がそのまま使える。`profiles` だけ衝突回避して移植するのが最小。
- **B. Risyu+ が独自 users テーブル＋独自セッション（Cookie/JWT）の場合**: 
  - ガチャのRPCを「サーバー側（Next.js Route Handler / Server Action）で Risyu+ のセッションを検証し、service_role で RPC を呼ぶ」形に変更する。または、独自JWTに `sub`=Risyu+のユーザーIDを載せて Supabase に渡し、RLS で `auth.jwt()->>'sub'` を使う。
  - **service_role キーはサーバー環境変数のみ**（`NEXT_PUBLIC_` を付けない）。クライアントに出さない。
  - 抽選・残高更新は引き続き**サーバー側/DB側で行う**（クライアント信用禁止）。
- どちらでも、`user_id` 列の型（uuid か bigint か）を Risyu+ のユーザーID型に合わせる。

### 4.2 置き換えるもの
1. **`profiles`（ガチャ版）** → 名前衝突を避けるため廃止し、**`gacha_wallets`（user_id, coins, pity_count）** のようなガチャ専用テーブルに分離。ニックネーム・ロール(管理者)は Risyu+ の users から取得。
2. **`handle_new_user` トリガー** → 廃止。代わりに「初回ガチャ画面アクセス時に `ensure_gacha_user(user_id)` を呼び、ウォレット・スターター所持品・デフォルト装備を作成」する関数/処理にする（冪等に）。2人限定アプリなので、Risyu+ 側のユーザー作成処理から呼んでもよい。
3. **`is_admin()`** → Risyu+ の管理者判定（Risyu+ は「管理者=ユーザー本人、パートナー=彼氏」の2人構成）に差し替え。
4. **RLS/RPC**: `auth.uid()` を第4.1で決めた方式に置換。全RPC（`draw_gacha`, `admin_*`）の先頭の本人確認部分を書き換える。
5. **`src/lib/supabase/auth.tsx` の `AuthGate`/`useAuth`** → 廃止し、Risyu+ の既存の認証コンテキストから `{ userId, isAdmin, signOut }` を返す薄いアダプタに差し替える（`useAuth` の戻り値の形を保てば、他のコードはほぼ無改修）。ログイン画面（`title.png` 表示のもの）も不要になる。
6. **`src/lib/supabase/client.ts`**（`sb()`）→ Risyu+ の既存 Supabase クライアントを再利用。2つのクライアントを作らない。

### 4.3 名前衝突の回避
テーブル・関数・enum・バケットはガチャ専用であることが分かる名前にする。方法は次のいずれか（Risyu+ 側の既存名を調査して選ぶ）:
- **`gacha` スキーマに全て移す**（推奨。ただし Supabase API で公開スキーマに追加する設定が必要）
- または `gacha_` プレフィックスを全テーブルに付ける（`avatar_equipment` → `gacha_avatar_equipment` など）。`gacha_themes` / `gacha_parts` / `gacha_rates` は既にプレフィックス付き。

### 4.4 移行手順（初期データは破棄なので「新規作成」でよい）
- STEP 1: Risyu+ の認証・DB・環境変数・フレームワークのバージョン・既存テーブル名を調査し報告（実装はまだしない）
- STEP 2: 新しい SQL マイグレーションを作成（0001〜0018 を元に、スキーマ/プレフィックス、ウォレット分離、認証方式の置換を反映して**1本または少数に再構成**）。テストデータ・テスト用シードは含めない。
- STEP 3: Storage バケット `parts`（公開）/ `albums`（非公開）を作成し、`public/parts` の初期画像・`public/avatar/base_body.png` などの静的素材を配置
- STEP 4: アダプタ（`useAuth` 差し替え）とコードを `src/features/gacha/` 等に取り込み、ルートを Risyu+ に追加（例: `/gacha/...`）。Risyu+ の既存ナビにエントリ追加
- STEP 5: デザイン調整（第6章）
- STEP 6: 動作確認（`docs/TEST_CHECKLIST.md` を参考。2アカウントでパートナーのアバター反映、10連、天井、冪等リトライ）
- STEP 7: Vercel（Risyu+）にデプロイ。環境変数は既存のものを使用

> 進め方: 各STEPの終わりでユーザー（初心者）向けに「何をどこで実行するか」を手順で説明すること。SQL は Supabase の SQL Editor で実行する手順を明記する。

---

## 5. ゲームルール・定数（`src/lib/gacha/engine.ts` と SQL）

- 価格: 1回 100 チケット / 10連 900 チケット
- 天井: 100回で SSR 確定（`pity_count` は全テーマ共通、0–99）。天井ヒット時は「天井！！！」演出
- 10連の最後の1枠は R 以上確定
- ダブり: 所持済みなら重複ポイント（チケット）に変換。N=10 / R=20 / SR=50 / SSR=200 / SECRET=500（暫定。**`engine.ts` と SQL の `duplicate_points()` を必ず一致させる**）
- 初期排出率: 通常 N60 / R28 / SR8.9 / SSR3 / SECRET0.1、確定枠 N0 / R80 / SR16.8 / SSR3 / SECRET0.2（`gacha_rates` で管理者が変更可）
- 冪等性: 抽選リクエストは `request_id`(uuid) で重複防止。通信失敗時は同じ ID で再送
- 履歴は直近100件のみ保持

---

## 6. アバター描画仕様

- ベース体: `public/avatar/base_body.png` = **64×96**
- パーツキャンバス: **132×136**、体の位置は **(BODY_X=31, BODY_Y=23)**。旧形式の 64×96 画像は naturalWidth/Height で検出して体の位置に自動配置
- 定数は `src/lib/avatar/adjustment.ts`: `PART_WIDTH=132`, `PART_HEIGHT=136`, `BODY_X=31`, `BODY_Y=23`, `MAX_OFFSET=140`
- 位置調整（adjustment jsonb）は体座標基準。描画は CSS transform（`Avatar.tsx` の `CssLayer`）。GIF も同じ経路
- `Avatar` 親要素は体サイズで、広いキャンバスは `pointer-events-none` ではみ出し表示。`body { overflow-x: clip }` が必要
- レイヤー順: 管理画面の `layer_order` と `src/lib/avatar/equipment.ts` の `layerUrls`。「シューズ」は頬とトップスの間。アクセサリーは着用順
- `globals.css` の `.btn` は unlayered のため Tailwind の padding を上書きする → コンパクトなボタンは `.btn.btn-sm`

---

## 7. デザイン・フォント・PWA

- ガチャ側カラー（tailwind.config.ts）: milk `#FFF8FA`, petal `#FFE3EC`, rose `#F7A8C4`, berry `#C2527F`, plum `#5A3050`, lilac, mint, honey。ピクセル風フォントを使用
- Risyu+ 側: ベージュ/くすみピンク/ブラウン基調、**外部フォント不使用（OS標準フォント）**
- 要決定: (a) ガチャ画面もRisyu+のトーンに寄せるか、ガチャ世界観としてピンクを保つか (b) 外部フォント（`--font-body`/`--font-pixel` の Google Fonts）は**外してOS標準＋画像/CSSで代替**（Risyu+ の方針に合わせる）
- PWA: ガチャ単体の `apple-touch-icon.png` やマニフェストは統合時に Risyu+ のものへ一本化
- ローダー（跳ねるハート）、`title.png` 等の `public/ui/` の画像は、必要なものだけ移す

---

## 8. Risyu+ チャットに確認・判断してほしい事項（STEP 1 の報告に含める）

1. 認証方式の実体（Supabase Auth か独自テーブル＋独自セッションか）、ユーザーIDの型、管理者の判定方法
2. 既存のテーブル名・関数名・バケット名の一覧（衝突確認）
3. Next.js / React / Tailwind / supabase-js のバージョン差
4. 環境変数の名前（`NEXT_PUBLIC_SUPABASE_*` の名称が同じか）
5. ナビゲーションへの追加方法（タブ/メニュー）
6. 「パートナー」の特定方法（Risyu+ の2人の関係から相手のuser_idを取得できるか）
7. スキーマ分離 or プレフィックスのどちらにするか
8. デザイントーンとフォントの方針
9. Risyu+ の既存ビルド計画（ステージ式）のどこに「ガチャ統合」ステージを入れるか

---

## 9. 依頼プロンプト（Risyu+ チャットへ貼り付け）

```
Risyu+ に、別リポジトリで完成した「Risyu+ Gacha Lab」（きせかえガチャ）を機能として統合したいです。
添付の INTEGRATION.md が引き継ぎ資料です（リポジトリ: Urinaivi/Rishu-plus-gacha、アプリは risyu-gacha-lab フォルダ）。

決定事項:
- Vercel・Supabase は Risyu+ のものに統一する
- ガチャのテストデータは全部破棄し、ゼロから始める（データ移行は不要）
- 認証は Risyu+ の方式（ニックネーム＋パスワード）に合わせる。ガチャ側の Supabase Auth / profiles / handle_new_user は使わない
- Risyu+ の既存機能は壊さない・削除しない
- Risyu+ の方針（無料プランのみ、スマホ優先、外部フォントなし）を守る

進め方:
1. まず実装せず、INTEGRATION.md の「8. 確認・判断してほしい事項」を調査して報告してください（認証の実体、既存テーブル名、バージョン差、環境変数など）。
2. 報告を見て私が方針を決めたら、STEP 2 以降（SQL作成 → バケット → コード取り込み → デザイン調整 → 動作確認 → デプロイ）を1STEPずつ進めてください。
3. 私はデプロイ初心者なので、SQL を実行する場所やボタン、確認方法を毎回具体的に説明してください。
4. service_role キー等の秘密情報は、私に貼らせず、Vercel/Supabase の画面で設定する手順だけ示してください。
```

---

## 10. 補足（単体版の未完了事項）

- `supabase/migrations/0018_outfit_order.sql`（コーデ並べ替え用 `sort_order`）は単体版 Supabase では未実行の可能性あり。**統合では新規マイグレーションに含めるので、単体版への実行は不要**
- 単体版でスマホの位置調整プレビューが表示されない不具合は CSS描画へ変更済みだが、実機での確認は未了。統合後の実機確認項目に入れること
- 未検証: 実機 iPhone/Safari、実 Supabase での通し動作
