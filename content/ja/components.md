---
description: .wf コンポーネントの書き方です。script、マークアップ、リアクティブな値、ブロック、スコープ付きのスタイルを説明します。
---

コンポーネントは、画面の一部をまとめた再利用できる単位で、1 つの `.wf` ファイルに書きます。まずは、それだけで動く小さな例です。

```wf live
<script lang="ts">
  let count = $state(0)
</script>

<button onclick={() => count++}>
  {count} 回クリックしました
</button>

<style>
  button { font-weight: bold }
</style>
```

| 部分 | 役割 |
|---|---|
| `<script lang="ts">` | 状態や処理を書く（TypeScript） |
| マークアップ | 画面の構造を書く（HTML に `{式}` やブロックを足したもの） |
| `<style>` | このコンポーネントだけに効く CSS を書く |

## 複数の機能を組み合わせた例

よく使う書き方をまとめて並べた例です（`todos.wf.ts`・`TodoItem.wf`・`summarize`・`user` などの関連ファイルと定義は省略しています）。それぞれの詳しい書き方は、下の各節と[ルーン](/docs/runes)・[ブロック](/docs/blocks)を参照してください。

```html
<script lang="ts">
  import { todos } from "./todos.wf.ts"     // .wf.ts で作った状態も読める
  let { header }: { header: Snippet } = $props()
  let count = $state<i32>(0)                // number は省略時 f64、i32 は型注釈で
  let query = $state("")
  let visible = $derived(todos.filter(t => t.title.includes(query)))
  let stats = $derived.heavy(summarize(todos))  // Web Worker で計算（最初の結果までは undefined）
</script>

<script lang="ts" host>
  // 常に JS で動くコード（fetch・DOM 読み取り・外部ライブラリ）
  export async function load() { return (await fetch("/api/todos")).json() }
</script>

{@render header()}
<input bind:value={query} />
<button onclick={() => count++}>{count}</button>
{#each visible as t (t.id)}
  <TodoItem todo={t} />
{:else}
  <p>なし</p>
{/each}

{#await user}
  <p>読み込み中…</p>
{:then u}
  <p>{u.name}</p>
{:catch e}
  <p>{e.message}</p>
{/await}

<style> p { color: gray } </style>   <!-- 既定ではこのコンポーネント内だけに効く（全体には :global()） -->
```

**クラスの付け外し**：`<li class="item" class:done={t.done} class:active>`（`class:active` は変数 `active` の省略形）。元のクラスと合わせて 1 つの `class` にまとめるので、サーバーレンダリング・ハイドレーション・どの出力先でも同じクラスになる（`examples/ClassToggle.wf`）

**要素の参照（`bind:this`）**：`<input bind:this={input} />` で要素そのものを `$state` に入れる。描画したときに入り、`{#if}` などで要素が消えると `null` に戻る。`$effect` は描画のあとに動くので、そこで使う（フォーカス・大きさを測る・canvas に描く・外部ライブラリに渡す）。型チェックではタグの型（`<input>` なら `HTMLInputElement`）が変数の型に合うかを確かめる。コンポーネント（`<Card bind:this>`）には使えない（WF502）。サーバーレンダリングでは何もしない（`examples/Focus.wf`）

```ts
let input = $state<HTMLInputElement | null>(null)
$effect(() => { input?.focus() })
```

**`$effect` と `$context`**（ブラウザで動く JS。どの出力先でも使える）

```ts
// コンポーネントが画面に入ったあとに動き、読んだ値が変わるたびにもう一度動く。返した関数は次の実行の前と、コンポーネントが消えるときに動く
$effect(() => {
  document.title = `${count} 件`
  const t = setInterval(tick, 1000)
  return () => clearInterval(t)
})

// 下にあるコンポーネントすべてに値を渡す（props で順に渡さなくてよい）
$context.set("theme", { get name() { return dark ? "dark" : "light" } })
const theme = $context.get<{ name: string }>("theme")   // 子・孫のコンポーネントで
```

- `$effect` はサーバーレンダリングでは動かない（ブラウザがハイドレーションのあとに動かす）。`$context` はサーバーレンダリングでも同じように届く
- WASM・静的 JS のコンポーネントでも、`$effect` の中で読み書きする値は JS から触れるように出力する

`{#await 値}…{:then v}…{:catch e}…{/await}`：Promise が決まるまでは最初の部分、決まったら `{:then}`（値）か `{:catch}`（エラー）を出す。Promise でない値は、すぐに `{:then}` になる。`{#await 値 then v}…{/await}` と書くと、待っている間は何も出さない。

- 値が別の Promise に替わったら、前の Promise の結果は使わない（遅れて決まっても表示しない）
- `{:then}` の値は、`{#each}` の要素と同じく変わる値として渡るので、`{:then { name, age }}` のような分割代入もできる
- サーバーレンダリングでは、Promise なら待っている間の部分を出す。ブラウザでも、決まった Promise でも一度は待っている間の部分を出すので、サーバーの HTML をそのままハイドレーションできる
- 型チェック：`{:then u}` の `u` は Promise を解いた型（`Awaited<T>`）、`{:catch e}` の `e` は `any`

書き方の一つひとつは、リファレンスの [テンプレートの書き方](/docs/template-syntax)・[ブロック](/docs/blocks)・[ルーン](/docs/runes) に、動かせる例つきでまとめています。
