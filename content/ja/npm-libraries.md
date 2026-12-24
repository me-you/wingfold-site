---
description: ブラウザで npm パッケージを使う方法と、ほかのフレームワークのコンポーネントをアイランドや headless ライブラリとして使う方法です。
---

`wingfold convert` で書き換えられないコンポーネントやライブラリは、そのまま使える。

**npm のパッケージをブラウザで読む**：ブラウザで動くコード（コンポーネント・`.wf.ts`・`.ts`）が `import … from "パッケージ名"` で読むものを、`wingfold kit build` が `node_modules` から `/_wf/npm/…` にコピーし、import をその URL に書き換える（`crates/wingfold_kit/src/npm.rs`）。

- 束ねず（バンドルせず）にファイルのまま置く。ほかのファイルと同じく minify・圧縮・ハッシュ付きの名前（1 年キャッシュ）になる
- 探し方は Node と同じ：`exports`（条件は `browser`・`import`・`module`・`default` と `production` / `development`。書かれた順に最初に合うもの）、なければ `browser`・`module`・`main`
- ES モジュールはそのまま。CommonJS（React など）は ES モジュールに包み直す：`exports.x = …` などで出している名前を読み取って名前付きの export にし、`export default` は `module.exports`
- `process.env.NODE_ENV` は `"production"`（`wingfold kit dev` では `"development"`）に置き換え、`if` で使われない側の `require` は読み込まない（React は本番用だけが入る）
- サーバーのコードは、Node などがそのまま `node_modules` から読む

**島（React・Vue のコンポーネントを Wingfold のコンポーネントの中に置く）**：`@wingfold/runtime/react` と `@wingfold/runtime/vue`。`$effect` の中で呼ぶと、そこで読んだ値が変わるたびに新しい props で描き直す（React・Vue の中の状態は残る）。Wingfold のコンポーネントが消えると片付ける。ブラウザでだけ描く（サーバーは空の要素を送る）。

```svelte
<script lang="ts">
  import { react } from "@wingfold/runtime/react";
  import Chart from "./Chart.tsx";            // アプリの .tsx / .jsx も、npm のコンポーネントも

  let { points } = $props();
  let picked = $state(0);
  let el = $state<HTMLElement | null>(null);
  $effect(() => react(el, Chart, { points, onPick: (n: number) => (picked = n) }));
</script>

<div bind:this={el}></div>
```

- アプリの `.tsx`・`.jsx` は `wingfold kit build` が JSX を変換する（React の自動のランタイム `react/jsx-runtime`）。`.vue` のファイルは島にせず `wingfold convert` で書き換える（`@wingfold/runtime/vue` はビルド済みの Vue のコンポーネントのため）
- 島を使うページは React（brotli で約 60 KB）や Vue（約 40 KB）も読み込む。全体を書き換えるまでのつなぎに

**ヘッドレスなライブラリ**：見た目を持たず、状態と計算だけを持つライブラリ（TanStack Table の `@tanstack/table-core` など）は、Wingfold の `$state` から使える。`@wingfold/runtime/table` は TanStack Table をつなぐもの。オプションを getter のまま読むので、表を読むマークアップは `rows` や `state` が変わると描き直される。サーバーでも描ける（最初の HTML に表が入る）。

```svelte
<script lang="ts">
  import { createTable, getCoreRowModel, getSortedRowModel, flexRender } from "@wingfold/runtime/table";

  let { rows } = $props();
  let state = $state({});
  const table = createTable({
    get data() { return rows },
    columns,
    get state() { return state },
    onStateChange: (u: any) => (state = typeof u === "function" ? u(table.getState()) : u),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
</script>

{#each table.getRowModel().rows as row (row.id)}
  <tr>{#each row.getVisibleCells() as cell (cell.id)}<td>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>{/each}</tr>
{/each}
```

- `npm i react react-dom`・`npm i vue`・`npm i @tanstack/table-core` が要る（使うものだけ）。型は `@types/react` などを入れると効く
- Rust のサーバーでも、表のコンポーネントを最初の HTML まで描ける（見出し・行・セル・最初の並べ替え・ページ分け・列の表示/非表示。列のグループと、最初から絞り込みが入った状態は WF601）。今の制限：`wingfold kit dev` は保存のたびに npm のファイルも置き直す（島と表の例で、ビルド全体が 60〜80 ms）
