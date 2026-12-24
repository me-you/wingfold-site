---
description: wingfold convert は、Vue と React のコンポーネントを .wf ファイルに一度だけ書き換えます。
---

Vue の SFC（`.vue`）と React の関数のコンポーネント（`.jsx`・`.tsx`）を、Wingfold のコンポーネント（`.wf`）に書き換える。**1 回きりの変換**で、出てきたものはそのアプリのコードとして持つ（元のライブラリのその後の版は追わない。shadcn/ui と同じ考え方）。`wf` コマンドに入っている（Rust 製。Node.js も追加のパッケージも要らない）。

```sh
wingfold convert src/components --out app/lib/converted  # フォルダごと（--out を省くと元の隣に書く）
wingfold convert Button.vue Card.tsx --json          # 結果を wingfold check --json と同じ形で
```

- 書いたあと `wingfold fmt` で整え、`wingfold check` で確かめる（同じプロセスの中で）。変換の報告と `wingfold check` の結果をまとめて出す（エラーがあれば終了コード 1）
- 速さ：1 ファイルで約 0.01 秒、700 ファイルで約 0.3 秒（整形と確かめを含む）
- 変換できなかった所は、場所と直し方を付けて報告する：
  - **WF701（警告）**：近い形にしたが同じではない。確かめてほしい（例：`watch` → `$effect`）
  - **WF702（エラー）**：写せない。TODO のコメントで残す（例：render 関数、自作のディレクティブ、`v-html`、クラスのコンポーネント、自作のフック）
  - **WF703（警告）**：CSS（scss、CSS モジュール、`:deep()`、CSS ファイルの import）
  - **WF704（警告）**：Wingfold に相当がない import（vue-router・pinia・react-query など）
- `--json` の出力を AI のエージェント（Claude Code など）に渡せば、残りを直させる流れが作れる

**Vue**（`<script setup>` と、Options API の基本：`props`・`emits`・`data`・`computed`・`methods`・`watch`・`mounted`・`unmounted`）

| Vue | Wingfold |
|---|---|
| `defineProps` / `withDefaults` / 分割代入の既定値 | `let { a, b = 1 }: { … } = $props()` |
| `defineEmits` と `emit("change", v)` | コールバックの props `onchange` と `onchange?.(v)` |
| `defineModel()` | `modelValue` の props と `onupdatemodelvalue` |
| `ref` / `reactive`（`.value` は外す） | `$state` |
| `computed` | `$derived` |
| `watchEffect` | `$effect` |
| `watch(src, cb)` | 最初の 1 回を飛ばす `$effect`（WF701） |
| `onMounted` / `onUnmounted` | `$effect`（WF701） / 片付けを返す `$effect` |
| `provide` / `inject` | `$context.set` / `$context.get` |
| `{{ x }}`・`v-if` / `v-else-if` / `v-else`・`v-for` | `{x}`・`{#if}`・`{#each … (key)}` |
| `:attr`・`v-bind="obj"`・`@click`（`.prevent` などの修飾子はコードに） | `attr={…}`・`{...obj}`・`onclick={…}` |
| `v-model`（要素） / コンポーネントへの `v-model` | `bind:value`・`bind:checked` / props とコールバック |
| `:class="{ a: x }"`・`:style="{ … }"`・`v-show` | `class:a={x}`・`style="…"`・`display` の切り替え |
| `<slot name="x" :item="i">`・`<template #x="{ item }">` | `{@render x?.({ item: i })}`・最上位の `{#snippet}` を props で渡す |
| `ref="el"` | `bind:this={el}` |
| `<style scoped>`（`:deep()` は `:global()` に） | `<style>` |

**React**（関数のコンポーネント。書き方を絞った範囲）

| React | Wingfold |
|---|---|
| コンポーネントの引数（分割代入・`props.x`） | `$props()` |
| `useState` と `setX(v)` / `setX(p => …)` | `$state` と `x = v` / `x = …` |
| `useReducer` | `$state` と dispatch の関数 |
| `useMemo` / `useCallback` | `$derived` / ただの関数 |
| state や props から計算した値（`const total = …`） | `$derived` |
| `useRef` を要素に付けたもの / それ以外 | `$state` と `bind:this` / `{ current }` の箱 |
| `useEffect` / `useLayoutEffect` | `$effect`（依存の付け方が違うときは WF701） |
| `useContext` / `<Ctx.Provider value>` | `$context.get` / `$context.set` |
| 早い `return` | `{#if}{:else}` |
| `cond && <X/>`・`c ? <A/> : <B/>`・`list.map(x => <li key>)` | `{#if}`・`{#each … (key)}` |
| `className`・`htmlFor`・`onClick`・`style={{ fontSize: 12 }}` | `class`・`for`・`onclick`・`style="font-size: 12px"` |
| `value` と `onChange={e => setX(e.target.value)}` | `bind:value={x}` |
| `{children}`・型が `ReactNode` の props | `{@render children?.()}` |
| JSX を渡す props（`icon={<I/>}`）・render props | 最上位の `{#snippet}` を props で渡す |
| `React.ReactNode`・`React.FormEvent` などの型 | `Snippet`・`Event` などの型 |

写せないもの：クラスのコンポーネント、自作のフック（`.wf.ts` の関数に直す）、HOC、`forwardRef` の ref、`cloneElement`・`Children`、ポータル、`dangerouslySetInnerHTML`、JSX を入れた変数、CSS-in-JS。
