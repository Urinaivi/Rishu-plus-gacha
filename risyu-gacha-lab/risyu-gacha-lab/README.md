# Risyu+ Gacha Lab

Risyu+本体から完全に独立したガチャ・着せ替え体験サイト。

## 起動
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 抽選エンジン・ストアの単体テスト(14件)
```
Supabase未設定ならデモモードで動作します（データはブラウザlocalStorage、端末間共有なし）。

## 構成
- `src/lib/gacha/engine.ts` 抽選エンジン（DB非依存の純関数。本体移植用）
- `src/lib/demo/store.ts` デモ用状態管理（コイン・無料枠・冪等性・履歴）
- `src/lib/gacha/demoData.ts` 仮テーマ・仮アイテム（`imageUrl`を入れると正式素材に差し替わる）
- `public/avatar/base_body.png` 共通ボディ(64×96)
- `src/lib/avatar/equipment.ts` 装備・レイヤー順ロジック（純関数）
- `public/parts/` 仮パーツ画像(64×96)。`scripts/gen_placeholders.py`で再生成
- `supabase/migrations/0001_init.sql` DBスキーマ + RLS

## 公開
GitHubへpush → Vercel(Hobby)でImport → 環境変数を設定。`SUPABASE_SERVICE_ROLE_KEY`はサーバー専用。
