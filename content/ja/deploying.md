---
description: Vercel・Netlify・Leapcell などへのデプロイ方法です。
---

| 配置先 | すること | しくみ |
|---|---|---|
| Vercel | ビルドコマンドは `npm run build` のまま（Vercel のビルドでは `VERCEL=1` なので自動）。手元では `wingfold kit build app --out dist --adapter vercel` | `.vercel/output`（Build Output API v3）を書く。`static/` は `dist/client`（`.br`・`.gz`・`_headers` を除く。圧縮は Vercel がする）、`functions/index.func` は `dist/server` と `node:http` の `(req, res)` のハンドラ（Node.js 22、レスポンスのストリーミング付き）。関数のフォルダは自分の中身しか持てないので、サーバーのコードが読む npm のパッケージ（とその依存）を `node_modules` からコピーする。`config.json` は `_headers` をヘッダーに、事前レンダリングしたページをそのパスに、次に静的ファイル、残りを関数へ |
| Netlify | 同じく自動（`NETLIFY=true`）。初回に手元で `--adapter netlify` を付けてビルドし、できた `netlify.toml` をリポジトリに入れる | `.netlify/v1/functions/wf-server.mjs`（Frameworks API）：`dist/server` の fetch の入口（Workers と同じ `fetch.ts`）を呼ぶ関数。`path: "/*"`・`preferStatic: true` で静的ファイルが先。公開するフォルダは `dist/client`（`_headers` はそのまま効く）。依存のまとめは Netlify がする |
| Leapcell・Render・Railway・Fly.io など（Node のサーバーを動かすところ） | ビルドコマンド `npm install && npm run build`、起動コマンド `npm start`（`node dist/server/node.js`）。ポートは `PORT` の値で待ち受ける（Leapcell は 8080 をすすめているので、ポートの欄と `PORT` を 8080 にそろえる） | 追加のファイルは要らない |
| Cloudflare Workers・Deno Deploy | `dist/server/workers.js`・`dist/server/deno.js` | 上の表 |

- `--adapter` は `vercel` と `netlify`。指定がなければ、ビルドの環境変数（`VERCEL=1`・`NETLIFY=true`）から決める
- 決まった時刻に動かす処理は、配置先ごとに準備が違う：[コマンドと定期実行](/docs/commands)
- Vercel の Node.js の版は `WF_VERCEL_RUNTIME`（例：`nodejs24.x`）で変えられる

## Cloudflare Workers

`dist/server/workers.js` が Worker の入口、`dist/client` が静的ファイル（Workers Static Assets）になります。事前レンダリングしたページはファイルとして返るので、Worker は動きません。

```toml
# wrangler.toml
name = "my-app"
main = "dist/server/workers.js"
compatibility_date = "2026-12-01"

[assets]
directory = "dist/client"
```

```sh pm
npm run build
npx wrangler@4 login          # 初回だけ（うまくいかないときは npx wrangler@4 login --device）
npx wrangler@4 deploy         # → https://my-app.<サブドメイン>.workers.dev
```

- 環境変数は `wrangler.toml` の `[vars]`、秘密の値は `npx wrangler@4 secret put 名前`。`wf.json` の `public` でない変数は、起動時に Worker の vars・secrets から読まれる
- データベースは TCP でつなぎっぱなしにするドライバーが向かない：[データベース](/docs/database)

## Docker（Node のサーバーを動かすところ全般）

```dockerfile
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1
WORKDIR /app
COPY --from=build /app/package.json /app/bun.lock ./
RUN bun install --frozen-lockfile --production   # サーバーのコードが読む npm パッケージ
COPY --from=build /app/dist ./dist
ENV PORT=3000
EXPOSE 3000
CMD ["bun", "dist/server/bun.js"]
```

Node.js なら、`node:22-slim` で `npm ci` と `npm ci --omit=dev`、起動は `node dist/server/node.js`。

## 限られた人にだけ見せる

公開前に何人かに見せるだけなら、置き場所の機能で認証をかけるのが簡単です。

| 置き場所 | 方法 |
|---|---|
| Cloudflare Workers | Worker の設定の Domains & Routes で workers.dev に Cloudflare Access を有効にし、見せたい人のメールアドレスだけ許可する |
| Vercel | Deployment Protection（パスワード、または Vercel のログイン） |
| Netlify | パスワード保護（Site protection） |

検索エンジンもログイン画面より先には入れません。正式に公開するときに外します。
