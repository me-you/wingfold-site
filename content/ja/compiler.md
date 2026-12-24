---
description: .wf ファイルが JS や WASM になるまでの流れです。構文解析、スクリプトの解析、IR、出力を順に説明します。
---

- **パーサー**：`<script>`・`<script host>`・`<style>`・マークアップの分割。要素、属性（静的 / `{式}` / `"a {b}"` / `bind:` / `{...spread}` / 省略形 `{x}`）、`{#if}{:else if}{:else}`、`{#each 一覧 as 要素, i (キー)}{:else}`、`{#snippet}`、`{@render}`、コメント。エラーは位置付き。
- **スクリプト解析**（oxc で TypeScript を解析）：`$props` / `$state` / `$derived` / `$derived.heavy`、型注釈から WASM の型（i32 / f64 / bool / string / 構造体 / 配列）、関数の読み書き、`.wf.ts` からの import。
- **IR**：
  - 値ごとの依存関係をコンパイル時に確定
  - テンプレートは「静的 HTML の骨格 + 変化する箇所（ノードパス付き）」に分解。`<!>` は動的な中身の差し込み位置
  - 要素の唯一の子が `{式}` なら `textContent` を直接更新（差し込み位置を作らない）
  - スコープ付き CSS 用のクラスを各要素に付与
- **WASM / JS の振り分けと診断**

| コード | 重さ | 内容 |
|---|---|---|
| WF001 | エラー | マークアップの構文エラー |
| WF002 | エラー | スクリプトの構文エラー |
| WF003 | エラー | テンプレート内の式の構文エラー |
| WF101 | エラー | `<script host>` で `$state` などを使った |
| WF102 | エラー | `bind:` に `$state` 以外を指定した |
| WF103 / WF104 | エラー | `$props` / `$state` / `$derived` の受け取り方が違う（`$state` と `$derived` は変数の値として書く） |
| WF105 | エラー | コンパイラが使う名前（`$`・`$engine`・`$t0` など）を付けた。別の名前にする（`import jQuery from "jquery"`）。`$store` のような名前は使える |
| WF106 | エラー | `<script>` の中で値を `export` した。ほかのファイルで使うものは `.ts`（`$state` などは `.wf.ts`）か `<script host>` に書く |
| WF201 | 警告 | 派生値が JS に回った（理由付き） |
| WF202 | 警告 | `<script>` の関数が JS に回った（理由付き） |
| WF203 | 警告 | `<script host>` の関数が WASM で実行できる |
| WF204 | 警告 | 型が WASM で表現できず、値が JS に回った |

- WF201〜204 は `wingfold check --perf`（または `--explain`）のときだけ表示し、ビルドは止まりません
| WF301 | 警告 | `{#each}` にキーがない |
| WF401〜405 | エラー | JS 出力先での変換エラー・未対応の書き方 |
| WF406 | エラー | `<script worker>` のコンポーネントを Worker で動かせない |
| WF501 | エラー | Svelte の要素（`<slot>`・`<svelte:head>`・`<svelte:window>` など） |
| WF502 | エラー | Svelte のディレクティブ（`on:`・`style:`・`transition:`・`use:`・`let:`・`bind:group` など。`bind:this` はコンポーネントに付けたとき） |
| WF503 | エラー | Svelte のルーン・書き方（`export let`・`$:`・`$bindable`・`$derived.by`・`$inspect`・`svelte` の import など） |

WF501〜503 は、Svelte の記憶で書いたコード（人でも AI でも）が、エラーなしでコンパイルされて動かない（`on:click` は誰も起こさないイベントに、`style:color` はただの属性に、`$bindable` は実行時に未定義）のを防ぐ。どれも `help` に Wingfold での書き方を出す。`{@html}`・`{@const}`・`{#key}` は構文エラー（WF001）に直し方を添える。

**`wingfold check --json`**：診断を JSON 1 つで標準出力に出す（AI のエージェントやツール向け。`file`・`line`・`column`・`endLine`・`endColumn`・`severity`・`code`・`message`・`help`・`source`（`wf` / `ts`）。`--types` と一緒に使える。エラーがあれば終了コード 1）。
