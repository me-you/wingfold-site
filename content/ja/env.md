---
description: wf.json に環境変数を並べると、サーバーとブラウザで型付きの値として使えます。
---

使う環境変数を `app/wf.json` に書くと、ビルドが型付きのモジュールを 2 つ作る。

```json
{ "env": {
    "SESSION_SECRET": { "min": 32 },
    "DATABASE_URL": { "type": "url", "optional": true },
    "TODO_LIMIT": { "type": "int", "default": 20, "min": 1, "max": 100 },
    "MODE": { "type": "enum", "values": ["dev", "prod"], "default": "dev" },
    "PUBLIC_SITE_NAME": { "public": true, "default": "Wingfold demo" }
} }
```

```ts
// サーバーのコード（+page.ts・+server.ts・.server.ts など）
import { env } from "../$env.server.ts";

const limit = env.TODO_LIMIT;       // number
const secret = env.SESSION_SECRET;  // string
```

```ts
// どこでも（ブラウザ側のコードからも）
import { env } from "../$env.ts";

const siteName = env.PUBLIC_SITE_NAME;  // ビルドの時点の値
```

| | `app/$env.server.ts` | `app/$env.ts` |
|---|---|---|
| 中身 | `public` でない変数 | `"public": true` の変数 |
| 値を読むとき | サーバーの起動時（Node・Bun・Deno は `process.env` など、Workers は Worker の vars・secrets） | ビルドの時点（ビルドの環境 → `app/.env` → `default`） |
| 間違い・不足 | 起動を止め、すべての問題を並べる（`SESSION_SECRET: the length must be at least 32` など） | ビルドを止める |
| ブラウザ | 読み込めない（下） | 使える |

- 型：`string`（既定）・`int`・`number`・`boolean`（true/1/yes/on と false/0/no/off）・`url`・`enum`（`values`）。`min`・`max` は文字列なら長さ、数なら値。`optional`（なければ `undefined`）・`default`（`default` もビルドの時点で確かめる）
- `url` は、WHATWG の URL として読めるか（`URL.canParse` と同じ判定）を見る。`https://example.com`・`postgres://…`・`file:local.db` は通り、ホストのない `https://` は通らない。TypeScript のサーバーも、Rust のビルドとサーバーも同じ結果になる
- 空の値はないものとして扱う
- `wingfold kit dev` は `app/.env` をサーバーに渡す（すでに環境にあるものが優先。`.env` を変えたら `wingfold kit dev` を起動し直す）。本番は実行環境の環境変数で
- 秘密の値に `default` を書かない（サンプルの `SESSION_SECRET` の既定値はデモのためだけ）

**サーバー専用のファイルをブラウザ側から読み込めない**：ブラウザで動くコード（`.wf` のコンポーネント、ブラウザ向けの `.ts`）が、`*.server.ts`（`$env.server.ts` も）・`hooks.ts`・`+page.ts` などのルートのサーバー側のファイルを読み込むと、ビルドが止まる（秘密の値やデータベースのコードがブラウザに渡らないように）。`import type` や、型だけの `import { type User }` は消えるので使える。
