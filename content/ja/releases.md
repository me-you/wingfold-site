---
description: Wingfold の版ごとの変更と、これからの予定です。
---

## 0.3.1

- `wingfold create --db mysql` で作ったアプリが、手元の MySQL 8 以降に接続できるようになりました。0.3.0 以前に作ったアプリの直し方は[データベース](/docs/database)にあります

## 0.3.0

- **[`wingfold test`](/docs/testing)**：コンポーネント・ページ・API のテストを 1 つのコマンドで動かせます。`.wf` をそのまま import でき、Kit を使わないプロジェクトでも、Rust のサーバーでも使えます。`--frontend`・`--backend`・`--name`・`--watch` で絞れます。新しいアプリの `npm test` もこれになりました
- `@wingfold/runtime/testing` の `render` で、コンポーネントを描いてクリックや入力を試せます。`@wingfold/vite` を入れた Vitest でも使えます
- `wingfold create --ci github` で、確認とテストをする GitHub Actions のワークフローができます
- Kit の本番ビルドは、[アプリが使うランタイムだけ](/docs/assets)を配ります。新しいアプリの共通の JS は、brotli で 8.9 KB から 7.0 KB になりました
- `wingfold` コマンドのバイナリが約 3 分の 1 小さくなりました
- `export { a } from "./b.ts"` のような再エクスポートと、`import("./Late.wf")` が動くようになりました。そこから読み込むコンポーネントのスタイルも配られます
- 要素の `{...props}` に入っている `onclick` などの関数が、ハンドラとして呼ばれるようになりました
- `@wingfold/vite` のサーバーレンダリングで、コンポーネントが import するコンポーネントを見つけられるようになりました

**更新するときの注意**

- `@wingfold/runtime` は、コンパイルに使う `@wingfold/cli`・`@wingfold/vite` と同じ版にそろえてください
- サーバー専用のモジュール（`*.server.ts` など）をブラウザ側のモジュールから再エクスポートしていると、ビルドが止まります

## 0.2.1

- `<svg>` の中の `{#if}`・`{#each}`・`{#await}`・スニペット・コンポーネントに書いた図形が表示されるようになりました（`<math>` も同じ）
- 選択肢が `{#each}` などから来る `<select>` でも、`bind:value` と `value` が正しい選択肢を選びます。サーバーの HTML でも選ばれた状態になります
- `<select multiple>` の `bind:value` が、配列を読み書きするようになりました
- 25 個を超えるモジュールを import するページへの移動で、先読みが 404 になる不具合を直しました

## 0.2.0

- **[コマンドと定期実行](/docs/commands)**：`app/commands` に書いた処理を、サーバーを通さずに動かせます。引数は型付きで確かめ、`schedule` を書けば決まった時刻に動きます。自分のサーバーと Cloudflare Workers に対応し、Vercel と Netlify は実験的です（実際のデプロイではまだ試していません）。Rust のサーバーでも使えます
- `wingfold kit run` から、Cloudflare Workers のバインディング（KV・D1 など）を手元のデータで使えます（プロジェクトに Wrangler があるとき）

**更新するときの注意**：`app/commands` はコマンド専用のフォルダになりました。ほかの用途のファイルがあるとビルドエラーになるので、別の場所に移すか、名前を `_` で始めてください（このフォルダの中身はサーバー専用です）。

## 0.1.2

- バブルしないイベント（`onclose`・`oncancel`・`onload`・`onerror`・`onfocus`・`onblur`・`onscroll`、独自のイベントなど）のハンドラが呼ばれない不具合を直しました
- ハンドラの `event.currentTarget` が、`document` ではなくハンドラを書いた要素になりました
- `engine="wasm"` のコンポーネントで、`{#if}` や `{#each}` が置いたカスタム要素の、置かれた時点のイベントが届くようになりました
- デバッグパネルと DevTools 拡張に、コンポーネントごとの[エンジンと選ばれた理由](/docs/dev-server)が出ます。WebAssembly・静的 JS のコンポーネントの更新回数も数えます
- 配列が小さく WebAssembly の効果がないコンポーネントを、[開発中に知らせます](/docs/choosing-output)
- VS Code 拡張が、比較やアロー関数の `>` を対応のない括弧として色付けしなくなりました

## 0.1.1

- **`wingfold check --types`** が Kit のアプリの生成ファイル（`$api.ts`・`$env.ts`・`$env.server.ts`・`$i18n.ts`）を書くので、作った直後や clone した直後のアプリも、ビルドせずに型チェックできます。公開の環境変数に値がなくても通ります
- `wingfold check --types` をアプリの中のフォルダ（`app/routes` など）からも実行できます
- WebSocket（`+socket.ts`）のあるアプリの `$api.ts` が、TypeScript 7 でも型エラーになりません
- `app/wf.json` と `app/i18n/*.json` の誤りを、`wingfold check --types` がエラー（[KIT](/docs/errors#kit)）として表示します
- Rust のサーバーで `$api.ts` や `$types` がないときは、`cargo build` を 1 度実行するように案内します

## 0.1.0（プレビュー版）

最初の公開版です。API は 1.0 までに変わることがあります。

- **コンポーネント**：`.wf`（`$state`・`$derived`・`$effect`・`$props`・`{#if}`・`{#each}`・`{#await}`・`{#snippet}`）、スコープ付きの CSS、`.wf.ts` の共有の状態
- **コンパイラ**：仮想 DOM なし。コンポーネントごとに静的 JS・WebAssembly・動的 JS から選び、理由を表示
- **Web Worker**：`$derived.heavy`（派生値を Worker で計算）と `<script worker>`（コンポーネントの WASM の部分を Worker で動かす）
- **4 つの使い方**：コンポーネントとして組み込む、SPA（`@wingfold/runtime/spa`）、自分のサーバーで SSR（`wingfold build --ssr`）、フルスタックの Kit
- **Kit**：ファイルでルート、サーバーの `load`、API、フォーム送信、検証、セッション、多言語、WebSocket、事前レンダリング、ページのキャッシュ、CSS と画像の最適化、Bun・Node.js・Deno・Cloudflare Workers・Vercel・Netlify
- **Rust のサーバー**：`load`・API・サーバーレンダリングを Rust で（コンポーネントの HTML は TypeScript 版と同じ。表のコンポーネント・日付の書式化も）。画面は TypeScript の Kit、API だけ Rust、の組み合わせも（`"proxy"`）
- **道具**：型チェック（`wingfold check --types`）、言語サーバーと VS Code 拡張、`wingfold fmt`、`wingfold convert`（Vue・React から）、デバッグパネルとブラウザの拡張機能（`--dev`・`kit dev`）
- **雛形**：`wingfold create`（データベースなし、または SQLite・PostgreSQL・MySQL × Drizzle・Prisma。Rust 版は SQLx）
- **AI 向け**：`llms.txt`・`llms-full.txt`・エージェント用のスキル

全体は[機能一覧](/docs/features)を参照。

## これからの予定

いま決まっている予定はありません。今の制限は [JS 出力](/docs/js-output)・[WASM 出力](/docs/wasm-output)・[現在の制限](/docs/limitations)の各ページにあります。
