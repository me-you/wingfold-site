---
description: ビルドした Wingfold のコンポーネントを Vite などのバンドラーで、またはビルドなしの素の HTML（import map）で使う方法と、WASM の読み込み方。
---

`wingfold build` が書き出すのは `@wingfold/runtime` を import する標準の ES モジュール。ES モジュールを扱えるものなら何でも使える。

## Vite

[`@wingfold/vite`](https://www.npmjs.com/package/@wingfold/vite) を入れると、`.wf` をそのまま import できる。Vite 8 に対応。

```sh pm
npm install @wingfold/runtime
npm install -D @wingfold/vite vite
```

```js
// vite.config.js
import { defineConfig } from "vite";
import wingfold from "@wingfold/vite";

export default defineConfig({ plugins: [wingfold()] });
```

```html
<!-- index.html -->
<!doctype html>
<html lang="ja">
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

```js
// src/main.js
import { mount } from "@wingfold/runtime";
import App from "./App.wf";

mount(App, document.getElementById("app"), { title: "Hello from Vite" });
```

```sh pm
npx vite                   # 開発サーバー
npx vite build             # 本番用に dist/ へ
```

- 編集したコンポーネントはその場で差し替わる。`$state` の名前と順番が同じなら値も残る
- コンパイルエラーは、`.wf` の位置付きで Vite のオーバーレイに出る。ソースマップは `.wf` を指す
- ビルドでは、CSS はページの CSS ファイルに入り、WebAssembly と `$derived.heavy` のワーカーは別ファイルになる
- `wingfold({ devtools: true })` で、開発中に[デバッグパネル](/docs/setup)を出す
- TypeScript では、`tsconfig.json` の `types` に `@wingfold/runtime/env` と `@wingfold/vite/client` を足すと `.wf` の import に型が付く

## ほかのバンドラー

`wingfold build` が書き出した JavaScript を import する。webpack・Rollup・esbuild・Parcel がそのまま扱え、Wingfold 用の設定はない。確かめておくのは WASM の読み込みだけ（下を参照）。

```sh pm
npm install -D @wingfold/cli
npx wingfold build src --out dist-wf
```

```js
import App from "../dist-wf/App.js";
```

## ビルドなしのページ

ランタイムは素の JavaScript としても入っている（`node_modules/@wingfold/runtime/dist/`）。[import map](https://developer.mozilla.org/ja/docs/Web/HTML/Reference/Elements/script/type/importmap) を使えば、ページがすべてをサーバーから直接読み込める。

```sh
npx wingfold build src --out public/wf
cp -r node_modules/@wingfold/runtime/dist public/wingfold    # index.js と、それが読み込むファイル
```

```html
<!-- public/index.html -->
<!doctype html>
<html lang="ja">
  <head>
    <script type="importmap">
      {
        "imports": {
          "@wingfold/runtime": "/wingfold/index.js",
          "@wingfold/runtime/engine": "/wingfold/engine.js",
          "@wingfold/runtime/engine-worker": "/wingfold/engine-worker.js",
          "@wingfold/runtime/heavy": "/wingfold/heavy.js"
        }
      }
    </script>
  </head>
  <body>
    <div id="app"></div>
    <script type="module">
      import { mount } from "@wingfold/runtime";
      import App from "/wf/App.js";

      mount(App, document.getElementById("app"), { title: "Hello without a bundler" });
    </script>
  </body>
</html>
```

- `dist` はフォルダごとコピーする（中のファイルが互いに読み込む）
- ほかの 3 つは、一部のコンポーネントだけが読み込むランタイムの部分（レコードの一覧と WebAssembly、`<script worker>`、`$derived.heavy`）。使うコンポーネントがあるときだけブラウザが取りに行く
- import map の代わりに、`--runtime` で出力に別の読み込み先を書ける：`wingfold build src --out public/wf --runtime /wingfold/index.js` なら `import * as $ from "/wingfold/index.js"` になる
- サーバーで HTML を描くサイト（Rails・Laravel・Django・WordPress など）で、本番に JS のツールを置かずに一部だけ動きを付けたいときに向く。コンポーネントを一度ビルドして `public/wf/` と `public/wingfold/` を置き、テンプレートに `<div id="…">` とモジュールの script を書く
- モジュールごとに 1 リクエストになる。HTTP/2 ならコンポーネントが数個のうちは問題になりにくい。多いならバンドラーを使う

## WASM の読み込み

コンパイラが WebAssembly に移したコンポーネント（または `--wasm` でビルドしたもの）は、その `.wasm` を読み込む必要がある。読み込み方は `--wasm-load` で決める：

| `--wasm-load` | ファイル | 向いている使い方 |
|---|---|---|
| `fetch`（既定） | `Board.js` + `Board.wasm` | 素のページ（`.wasm` を `application/wasm` で配る）、Vite（`new URL("./Board.wasm", import.meta.url)` を見つけて `assets/` にコピーし、URL を書き換える） |
| `embed` | `Board.js` だけ（WASM を base64 で中に持つ。大きさは約 1.33 倍） | `new URL(…, import.meta.url)` を扱わないバンドラー、ファイルを 1 つにしたいとき |
| `import` | `Board.js` + `Board.wasm`、`import … from "./Board.wasm"` で読み込む | Cloudflare Workers、`.wasm` の import を設定したバンドラー |

- `.wasm` は `.js` の隣に置いたままにする（出力はそうなっている。コピーするときは両方）
- 迷ったら `--static-js` でビルドする。WASM を使わず、動きは同じで、多くの場合少し遅いだけ。WASM が効く場面は[出力の選び方](/docs/choosing-output)と [WASM 出力](/docs/wasm-output)を参照
