---
description: 自分のサーバー（Node.js・Bun・Deno・Express・Hono など）で Wingfold のコンポーネントを HTML にし、ブラウザでハイドレーションする方法。
---

サーバーレンダリングは Wingfold 単体でできる。コンポーネントをサーバー用とブラウザ用に 2 回ビルドする。サーバー用は HTML を返す関数になり、ブラウザ用はその HTML を描き直さずに引き継ぐ（ハイドレーション）。

```text
src/App.wf ──wingfold build --ssr──▶ server/App.js   App(props, r) → "<h1>…</h1>…"   （サーバーで）
           └─wingfold build────────▶ dist-wf/App.js  hydrate(App, el, props)          （ブラウザで）
```

## 1. 両方向けにビルドする

```sh pm
npx wingfold build src --out server --ssr --runtime @wingfold/runtime/server
npx wingfold build src --out dist-wf --wasm-load embed
```

- ブラウザ用の `--wasm-load embed` は、WebAssembly を JS に埋め込む指定。この例ではサーバーが `/client.js` しか配信しないので、WASM になるコンポーネントがあっても動くようにしている。`.wasm` を別ファイルで配信するなら、この指定を外し、ブラウザ用の JS と一緒に `.wasm` も配信する（[バンドラーと素のページ](/docs/bundlers)の「WASM の読み込み」）
- `--ssr` は文字列を返す関数を書き出す。DOM もエフェクトも WASM も使わない（サーバー用はいつもVanilla JS）
- `--runtime @wingfold/runtime/server` で、ランタイムのサーバー側を読み込むようにする
- `.wf.ts`・`.ts` もそれぞれ向けにビルドされるので、ファイル同士の import はどちらでも動く

## 2. サーバーで描く

```js
// server.js（Node.js。同じコードが Bun・Deno でも動く）
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { context } from "@wingfold/runtime/server";
import App from "./server/App.js";

const client = readFileSync(new URL("./public/client.js", import.meta.url));

createServer((req, res) => {
  if (req.url === "/client.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(client);
  }
  const props = { title: "Hello from the server" };
  const r = context();             // 描いたコンポーネントの CSS を集める
  const html = App(props, r);
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html>
<html lang="ja">
  <head>
    <style>${r.styles()}</style>
  </head>
  <body>
    <div id="app"><!--[-->${html}<!--]--></div>
    <script type="application/json" id="props">${JSON.stringify(props).replace(/</g, "\\u003c")}</script>
    <script type="module" src="/client.js"></script>
  </body>
</html>`);
}).listen(3000);
```

- `App(props, r)` は同期的に描いて HTML を返す。テキストと属性の値はエスケープされる
- `context()` が `r` を作る。描いたコンポーネントがそれぞれのスコープ付き CSS を 1 回ずつ足し、`r.styles()` がまとめて返す。JS が動く前から見た目が整うよう `<head>` に置く。`context()` はリクエストごとに新しく作る
- **HTML を `<!--[-->` と `<!--]-->` で囲む。** `hydrate` はこの目印で引き継ぐ範囲を見つける
- サーバーが使った props をブラウザに渡す（ここでは `<script>` の中の JSON。値でタグが閉じないよう `<` をエスケープする）
- 文字列を返せるサーバーなら何でも同じ。Express なら `res.send(page)`、Hono なら `c.html(page)`、Bun・Deno の `fetch` ハンドラーなら `new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } })`

## 3. ブラウザでハイドレーションする

```js
// client.js
import { hydrate } from "@wingfold/runtime";
import App from "./dist-wf/App.js";

const props = JSON.parse(document.getElementById("props").textContent);
hydrate(App, document.getElementById("app"), props);
```

```sh pm
npm install -D esbuild
npx esbuild client.js --bundle --format=esm --outfile=public/client.js
```

- `hydrate` はサーバーの HTML とコンポーネントを並べてたどる。既存の要素はそのまま使い（ノードを作らない）、イベントとエフェクトをそこに付ける。そのあとは mount したときとまったく同じに動く
- サーバーと同じ props を使う。HTML がコンポーネントの描くものと合わないときは、警告を 1 つ出し（`the server's HTML does not match, so the page is rendered again`）、最初から描き直すので、食い違ってもページが壊れることはない
- クライアントのバンドルには何を使ってもよい（Vite の `build.lib` やエントリーの追加、Rollup、webpack など）。import map を使えばバンドラーなしでもよい（[バンドラーと素のページ](/docs/bundlers)）
- `hydrate` も `mount` と同じく `{ destroy() }` を返す。`hydrate_props` は `mount_props` と同じく getter を受け取る（[JavaScript から使う](/docs/using-from-js)）

## 1 つのページに複数のコンポーネント

領域ごとに描き、領域ごとにハイドレーションするので、サーバーで描くページにいくつでも置ける（アイランド）：

```js
// サーバー：ページに context を 1 つ、コンポーネントごとに領域を 1 つ
const r = context();
const cart = Cart({ items }, r);
const search = Search({ q }, r);
// … <div id="cart"><!--[-->${cart}<!--]--></div> … <div id="search"><!--[-->${search}<!--]--></div>
```

```js
// ブラウザ
hydrate(Cart, document.getElementById("cart"), cartProps);
hydrate(Search, document.getElementById("search"), searchProps);
```

## 知っておくこと

- **モジュールの状態はリクエストをまたいで共有される。** `.wf.ts` のトップレベルの `$state` はサーバーのプロセスに 1 つだけなので、どのリクエストも同じ値を見る。リクエストごと・ユーザーごとのデータは、モジュールの状態ではなく props で渡す
- `$effect` はサーバーでは動かない（ハイドレーションのあとブラウザで動く）。`window` や `document` が要るコードは `$effect` かイベントハンドラーに書く
- 描画は同期的。データは `App(props, r)` を呼ぶ前に読み込み、props で渡す。`{#await}` はサーバーでは待っている間の部分を描く
- ブラウザで WASM を使うコンポーネントも、サーバーではVanilla JS で同じ HTML を描き、ブラウザで WASM のエンジンとしてハイドレーションする
- Kit がこの上に足すもの：ルーティング、`load`、ストリーミング、ページのキャッシュ、事前レンダリングなど。それらを自分で書き始めたら [Kit](/docs/kit) と[レンダリングとハイドレーション](/docs/rendering)を参照
