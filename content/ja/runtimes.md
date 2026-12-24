---
description: Kit が Bun・Node.js・Deno・Cloudflare Workers でそれぞれどう動くかです。
---

| 実行環境 | 起動 | 方式 |
|---|---|---|
| Bun | `bun dist/server/bun.js` | `Bun.serve` の `routes` にルートをそのまま登録。URL の照合は Bun 自身（Zig）が行い、ハンドラは Response を直接作る。API はメソッドごとに登録するので、未対応のメソッドは Bun が振り分けたうえで 405 になる |
| Node.js | `node dist/server/node.js` | `node:http` を直接使う。リクエストごとに Request / Response オブジェクトを作らない（Node でフレームワークが遅くなる主な原因）。`req.url` からパスを切り出し、生成した照合関数で探して、`writeHead` / `end` で Content-Length 付きで返す。`ctx.request` を使ったときだけ Request を組み立てる |
| Cloudflare Workers | `dist/server/workers.js`（静的ファイルは `dist/client` を Workers Static Assets で配信） | fetch ハンドラ。照合は生成した関数 |
| Deno | `deno run --allow-net --allow-read --allow-env dist/server/deno.js` | `Deno.serve` に fetch ハンドラを渡す。照合は生成した関数。`/_wf/` の静的ファイルは `Deno.readFile` で読み、一度読んだらメモリに置く |

- **ルートの照合関数はビルド時に生成**する：固定のパスは Map で 1 回で引き、パラメータ付きのパスは「区切りの数」で分けてから固定部分を比べる（`/users/new` は `/users/:id` より先）。実行時にルート表を組み立てたり正規表現を回したりしない
- サーバーの処理は、ルートが async でない限り同期のまま進む（Promise を作らない）
- ビルド結果だけで動く：ランタイムとアダプターは `wf` コマンドに組み込まれていて、`dist` に JS として書き出される
- **使うランタイムだけを出力する**：`app/wf.json` に `"runtimes"` を書くと、その入口（`dist/server/<名前>.js`）とアダプターだけを書き出す。書かなければ 4 つすべて。名前は `node`・`bun`・`deno`・`workers`。一度だけ変えたいときは `wingfold kit build … --runtime bun,workers`（`wf.json` より優先）。`--adapter vercel` のときは Node のアダプターを自動で足す。`wingfold kit dev` はこの設定に関係なく動く

```json
{ "runtimes": ["workers", "bun"] }
```
