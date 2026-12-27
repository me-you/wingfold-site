---
description: wingfold create が作るファイルと、Kit が読み取るファイル名の一覧です。
---

`wingfold create my-app` は、警告もエラーも 0 の小さなアプリを作ります。フレームワークが読むものはすべて `app/` の中にあります。

```text
my-app/
├─ app/
│  ├─ routes/
│  │  ├─ +layout.wf        すべてのページを囲むレイアウト
│  │  ├─ +layout.ts        そのデータ（load）、タイトル、meta
│  │  ├─ +page.wf          トップページ
│  │  ├─ +page.ts          そのデータ
│  │  ├─ +error.wf         エラーページ
│  │  └─ api/hello/
│  │     └─ +server.ts     API（GET /api/hello）
│  ├─ lib/
│  │  └─ Counter.wf        コンポーネント
│  ├─ static/              そのまま配信（favicon.svg → /favicon.svg）
│  └─ wf.json              設定（env・i18n・css・openapi など）
├─ tests/
│  ├─ app.test.ts          アプリのテスト（npm test。サーバーを立てずに API・ページ・コンポーネントを確かめる）
│  └─ tsconfig.json
├─ package.json            dev・build・start・check・cmd・test
├─ tsconfig.json
├─ README.md / README.ja.md
├─ .gitignore              生成ファイルも除外
├─ AGENTS.md               AI アシスタント向けのメモ
├─ CLAUDE.md               Claude Code 向け（AGENTS.md を読み込む）
└─ .claude/skills/wingfold-kit/
   ├─ SKILL.md
   └─ references/llms-full.txt
```

`--no-ai` を付けると、`AGENTS.md`・`CLAUDE.md`・`.claude/` は作りません。

## `routes/` のファイル

フォルダの構成がそのまま URL になります。`routes/users/[id]/+page.wf` は `/users/:id` です。

| ファイル | 役割 |
|---|---|
| `+page.wf` | ページ |
| `+page.ts` | ページの `load`・`title()`・`meta()`・`prerender`・`cache`・フォーム送信 |
| `+layout.wf` / `+layout.ts` | フォルダ以下のすべてのページのレイアウトと、そのデータ |
| `+error.wf` | フォルダ以下でエラーが起きたときのページ |
| `+server.ts` | API（`GET`・`POST` など） |
| `+middleware.ts` | フォルダ以下のすべてのルートに効くミドルウェア |
| `+socket.ts` | WebSocket |

## `app/` のそのほかのファイル

| ファイル | 役割 |
|---|---|
| `wf.json` | 設定：`env`・`i18n`・`css`・`images`・`csrf`・`openapi`・`timezone`（すべて省略できます） |
| `hooks.ts` | すべてのリクエストの前後に動く処理（`export const handle`） |
| `commands/<名前>.ts` | 手動か決まった時刻に動かす処理（[コマンドと定期実行](/docs/commands)）。このフォルダはコマンド専用で、ほかのファイルは `_` で始める |
| `.env` | `wingfold kit dev` で使う環境変数と、ビルド時に埋め込む公開値 |
| `i18n/<言語>.json` | 言語ごとのメッセージ |
| `app.css` | アプリのスタイルシート（自分で書いた CSS や Tailwind の出力） |

## ファイル名

同じフォルダに、書き出し先が同じになるファイルは置けません。`Card.wf` と `Card.ts` や `Card.wf.ts`（どれも `Card.js` になる）、大文字・小文字だけが違う名前（macOS と Windows では同じファイル）がこれに当たります。`wingfold build` と Kit は両方の名前を示してエラーで止まるので、どちらかの名前を変えてください。

## 自動で作られるファイル

ビルドのたびに書き直されるので、編集しないでください。

| ファイル | 役割 |
|---|---|
| `$api.ts` | API を呼ぶための型付きクライアント |
| `$env.ts` / `$env.server.ts` | 型付きの環境変数 |
| `$i18n.ts` | メッセージから型を付けた `t()`・`href()`・`n()`・`d()` |
