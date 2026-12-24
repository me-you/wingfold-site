---
description: Wingfold の書き方は Svelte 5 にとても近い一方、使えない書き方もあります。同じところ・違うところと、置き換え方をまとめています。
---

`.wf` は Svelte 5 のルーンの書き方をもとにしているので、Svelte を書いたことがあればすぐに読み書きできます。ただし Svelte そのものではないので、使えない書き方があります。間違えて書くと、コンパイラが `WF5xx` などのコードと直し方を出します（[エラーリファレンス](/docs/errors)）。

## そのまま使えるもの

- ルーン：`$state`・`$derived`・`$effect`・`$props`
- ブロック：`{#if}`・`{#each … (key)}`・`{#await}`・`{#snippet}`・`{@render}`
- `class:名前`、`bind:value`・`bind:checked`・`bind:this`、`onclick={…}` の形のイベント
- スコープ付きの `<style>` と `:global()`
- Kit のファイル：`+page.wf`・`+layout.wf`・`+page.ts` の `load`・`actions`・`+server.ts`・`+error.wf`・`(group)`・`[id]`（SvelteKit に近い置き方。ただし `[...slug]` のような残りのパスをまとめて受けるルートはない。必要なら SPA ルーターの `*rest` を使う）

## 書き換えが要るもの

| Svelte | Wingfold | 間違えたとき |
|---|---|---|
| `on:click={f}` | `onclick={f}` | WF502 |
| `bind:group`・`bind:innerHTML` など | なし（`bind:value`・`bind:checked`・`bind:this` だけ） | WF502 |
| `style:color={c}` | `style="color: {c}"` | WF502 |
| `transition:`・`in:`・`out:`・`animate:` | なし（CSS のトランジションと `class:`） | WF502 |
| `use:action` | なし（`$effect`） | WF502 |
| `<slot />`・`let:` | `children: Snippet` と `{@render children()}`、`{#snippet}` の引数 | WF501・WF502 |
| `<svelte:head>` | `+page.ts` の `title()`・`meta()`・`links()` | WF501 |
| `<svelte:window onkeydown>` | `$effect` の中で `addEventListener`（返す関数で外す） | WF501 |
| `{@html s}` | なし（要素で組み立てる） | WF001 |
| `{@const x = …}` | なし（`$derived` か関数） | WF001 |
| `{#key k}` | なし | WF001 |
| `export let x` | `let { x } = $props()` | WF503 |
| `$: y = x * 2` | `let y = $derived(x * 2)` | WF503 |
| `$bindable()` | なし（変更する関数を props で渡す） | WF503 |
| `$derived.by(() => …)` | `$derived(式)` | WF503 |
| `$inspect(x)` | `$effect(() => console.log(x))` | WF503 |
| `$effect.pre`・`$state.raw`・`$state.snapshot` | `$effect`・`$state`・値そのもの | WF503 |
| `import { onMount } from "svelte"` | `$effect` | WF503 |
| ストア（`writable`・`$store`） | `.wf.ts` の `$state` | WF503（import） |
| `createEventDispatcher` | 関数を props で渡す | WF503 |

## よくある書き換え

**props**

```svelte
<!-- Svelte 4 -->
<script>
  export let name = "";
</script>
```

```wf
<!-- Wingfold -->
<script lang="ts">
  let { name = "" }: { name?: string } = $props()
</script>
```

**スロット → snippet**

```svelte
<!-- Svelte -->
<div class="card"><slot /></div>
```

```wf
<!-- Wingfold -->
<script lang="ts">
  let { children }: { children: Snippet } = $props()
</script>

<div class="card">{@render children()}</div>
```

**マウント時の処理（`onMount`）**

```wf
<script lang="ts">
  let width = $state(0)
  $effect(() => {
    const onResize = () => (width = innerWidth)
    onResize()
    addEventListener("resize", onResize)
    return () => removeEventListener("resize", onResize)   // コンポーネントが消えるときに外す
  })
</script>
```

**ストア → `.wf.ts`**

```ts
// lib/cart.wf.ts
export const cart = $state({ items: [] as string[] })
export function add(item: string) {
  cart.items.push(item)
}
```

どのコンポーネントからでも `import { cart, add } from "./lib/cart.wf.ts"` で読み書きでき、`$` を付ける必要もない。

**イベントを親に知らせる（`createEventDispatcher`）**

```wf
<script lang="ts">
  let { onselect }: { onselect: (id: number) => void } = $props()
</script>

<button onclick={() => onselect(1)}>選ぶ</button>
```

## Wingfold だけにあるもの

- **型の注釈で数値の種類を決める**：`$state<i32>(0)` は整数。注釈がなければ `f64`。コンパイラが WASM に移せるかどうかの手がかりにもなる
- **`<script host>`**：常に JS で動くコード（`fetch`・DOM の読み取り・外部ライブラリ）を分けて書く
- **`$context`**：`setContext`／`getContext` の代わり
- **`$derived.heavy`**：計算を Web Worker で行う派生値（Svelte にはない。[Web Worker](/docs/workers)）
- **エンジンの自動選択**：コンポーネントごとに静的 JS か WebAssembly かをコンパイラが選ぶ（[出力の選び方](/docs/choosing-output)）

## 移すときの進め方

1. `.svelte` を `.wf` に名前を変える
2. `wingfold check` を実行する。使えない書き方はすべてコードと直し方つきで出る（`--json` なら AI や道具にも渡せる）
3. 上の表に沿って直す
4. `wingfold check --types` で型も確かめる

Vue・React のコンポーネントなら、`wingfold convert` で自動変換できる（[Vue・React からの移行](/docs/migration)）。
