---
description: .wf をコマンド 1 つでビルドし、どのページ・アプリにもマウントできる。Kit はフルスタック向けの追加機能。
---

`.wf` のコンポーネントは、依存が `@wingfold/runtime` ひとつだけの普通の ES モジュールになるので、どこにでも置ける。素の HTML、Vite や webpack のアプリ、Rails・Laravel・Django が描くテンプレート、既存の React・Vue アプリの一部分など。[Kit](/docs/kit) は、ルーティング・データの読み込み・サーバーレンダリングまで任せたいときの追加機能で、このページの内容には要らない。

## Kit を足すと変わること

| | Wingfold | ＋ Kit |
|---|---|---|
| コンポーネント（`.wf`）・ルーン・スコープ付き CSS・WASM 出力 | ✓ | ✓ |
| 動く場所 | どのページ・アプリでも | Wingfold のアプリ（`app/routes`） |
| ビルド | `wingfold build` で ES モジュールにし、あとは手持ちのバンドラー（なくてもよい） | `wingfold kit build` |
| ルーティング | ブラウザで動く [SPA ルーター](/docs/spa-router)（ルートはコードで書く） | ファイルでルートを決め、各ページをまずサーバーで描く |
| データ読み込み・API・フォーム・セッション・多言語 | いま使っているライブラリで | 組み込み |
| サーバーレンダリング | `wingfold build --ssr` と数行のサーバーコード（[サーバーレンダリング](/docs/server-rendering)） | 自動 |
| 開発サーバー | バンドラーのもの（保存でページを読み込み直す） | `wingfold kit dev`（状態を保ったままの HMR） |
| デバッグパネル・DevTools 拡張 | `wingfold build --dev` で：コンポーネント・更新・ページ（SPA ルーター使用時） | 同じものに加え、サーバーのデータを出すページとサーバーのタブ |

## インストール

```sh pm
npm install @wingfold/runtime        # ビルドしたコンポーネントが読み込むもの（アプリの dependencies）
npm install -D @wingfold/cli         # wingfold コマンド（ビルド済みバイナリ。Rust は要らない）
```

## 最初のコンポーネント

```wf
<!-- src/Counter.wf -->
<script lang="ts">
  let { label = "Clicks" }: { label?: string } = $props()
  let count = $state(0)
  let doubled = $derived(count * 2)
</script>

<button onclick={() => count++}>{label}: {count}</button>
<p>doubled: {doubled}</p>

<style>
  button { font-weight: 600 }
</style>
```

## ビルド

```sh pm
npx wingfold build src --out dist-wf
```

```text
src/Counter.wf      → dist-wf/Counter.js
src/lib/Card.wf     → dist-wf/lib/Card.js
src/lib/store.wf.ts → dist-wf/lib/store.js
src/lib/format.ts   → dist-wf/lib/format.js
```

- フォルダでもファイルでも、両方まぜても渡せる。フォルダを渡すと、中の `.wf`・`.wf.ts`・`.ts`（`.d.ts` は除く。隠しフォルダと `node_modules` は見ない）をすべてビルドし、サブフォルダの構成のまま出力するので、ファイル同士の import はそのまま動く
- import は出力の名前に書き換わる：`./Card.wf` → `./Card.js`、`./store.wf.ts` → `./store.js`、`./format.ts` → `./format.js`
- スコープ付き CSS は JS の中に入っている。コンポーネントが初めて作られたときに `<head>` へ `<style>` として 1 回だけ足される。読み込む CSS ファイルはない
- コンポーネントごとに合った実行方式（既定は静的 JS。並べ替えなどの重い計算は WASM、JS から配列を書き換えるなら動的 JS）が選ばれ、何を選んだか・なぜかがコマンドに表示される。WASM になったコンポーネントは `.js` の隣に `<名前>.wasm` も出す（[バンドラーと素のページ](/docs/bundlers)を参照）。選び方は[出力の選び方](/docs/choosing-output)
- `dist-wf/` は作り直せるので `.gitignore` に入れておく

## マウント

```js
// src/main.js
import { mount } from "@wingfold/runtime";
import Counter from "../dist-wf/Counter.js";

const app = mount(Counter, document.getElementById("app"), { label: "Likes" });
// あとで：app.destroy() で取り除き、エフェクトも止まる
```

- `mount(コンポーネント, target, props)` は `target` の末尾にコンポーネントを足し、`{ destroy() }` を返す
- いくつでも、いくつの場所にでもマウントできる。それぞれは独立している
- マウント後に props を変える、コールバックを受け取る、状態を共有する、React・Vue の中で使う：[JavaScript から使う](/docs/using-from-js)

## プロジェクトのスクリプト

```json
{
  "scripts": {
    "wf": "wingfold build src --out dist-wf",
    "wf:watch": "node --watch-path=src --watch-preserve-output scripts/build-wf.mjs",
    "dev": "wingfold build src --out dist-wf --dev && vite",
    "build": "npm run wf && vite build",
    "check": "wingfold check src --types"
  }
}
```

```js
// scripts/build-wf.mjs：src/ の中が変わるたびに実行し直される（node --watch-path）
import { execFileSync } from "node:child_process";

execFileSync("wingfold", ["build", "src", "--out", "dist-wf", "--dev"], { stdio: "inherit", shell: process.platform === "win32" });
```

- `wingfold build` 自体に監視モードはない。`node --watch-path`（Node.js 22 以降）が変更のたびにスクリプトを動かし直す。`wf:watch` をバンドラーの開発サーバーと並べて動かすと、`dist-wf/` の変化をバンドラーが見てページを読み込み直す
- `npm run check` は Wingfold のエラーと TypeScript のエラーを出す（[型チェック](/docs/type-checking)）。`--types` にはプロジェクトに `typescript` が入っている必要がある
- エディタ：VS Code の拡張機能と言語サーバーは、Kit を使うかどうかに関係なく同じように動く（[エディタの設定](/docs/editor-support)）

## デバッグパネルと DevTools

開発中は `--dev` を付けてビルドすると、ページにデバッグパネル（右下の Wingfold のロゴのボタン、Alt+Shift+D）が出て、[ブラウザの拡張機能 Wingfold DevTools](/docs/dev-server) も使える：

```sh pm
npx wingfold build src --out dist-wf --dev
```

| タブ | `wingfold build --dev` | `wingfold kit dev` |
|---|---|---|
| コンポーネント：コンポーネントツリー（要素・テキストも）、props、`$state`（書き換え可）、`$derived`、「ページで選ぶ」 | ✓ | ✓ |
| 更新：`$state` の変化、「更新を光らせる」 | ✓ | ✓ |
| ページ | [SPA ルーター](/docs/spa-router)を使うとき：ルート・`params`・`query`・`data`・表示したページの記録 | サーバーが渡したもの・表示したページの記録 |
| サーバー：リクエストごとにサーバーで何に時間がかかったか | | ✓ |

- `--dev` は各コンポーネントを包み、作られたこと（元のファイル・props・`$state`・`$derived`）をパネルに知らせる。`@wingfold/runtime/dev` を読み込む。本番は `--dev` なしでビルドする（出力に何も入らない）
- ページを何が配っていても動く：Vite、import map の素のページ（`--runtime /wingfold/index.js` なら、パネルは `/wingfold/dev.js` から読み込まれる）、自分のサーバー
- パネルと拡張機能は Kit のときと同じもの。各タブの中身は[開発サーバーと DevTools](/docs/dev-server)を参照

## Kit だけにあるもの

- 状態を保ったままの HMR。`wingfold build` では、変更するとページが読み込み直される
- ファイルで決めるルートとサーバーでのページ描画、サーバーで動く `load`、フォーム送信・セッション・多言語など Kit の機能、デバッグパネルのサーバーのタブ
- アプリがページ・データ・API を持つほど大きくなったら、[Kit](/docs/kit) は同じ `.wf` をそのまま使える

## 次に読む

- [バンドラーと素のページ](/docs/bundlers)：Vite、ビルドなしのページ、WASM の読み込み
- [JavaScript から使う](/docs/using-from-js)：外からの props、コールバック、状態の共有、React・Vue の中で使う
- [SPA ルーター](/docs/spa-router)：ブラウザで動くページ移動、ルートはコードで書く
- [サーバーレンダリング](/docs/server-rendering)：サーバーで HTML を作り、ブラウザでハイドレーションする
