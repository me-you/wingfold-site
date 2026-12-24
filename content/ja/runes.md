---
description: $state・$derived・$derived.heavy・$effect・$props・$context の書き方と、いつ計算され、いつ動くかをまとめたリファレンスです。
---

ルーンは `$` で始まる、コンパイラが特別に扱う書き方です。`.wf` の `<script>` と、`.wf.ts` のモジュールで使えます（`<script host>` では使えません。WF101）。import は要りません。

| ルーン | 働き |
|---|---|
| [`$state`](#state) | 変わる値。読んでいる場所が自動で更新される |
| [`$derived`](#derived) | ほかの値から計算する値 |
| [`$derived.heavy`](#derivedheavy) | 計算を Web Worker で行う派生値 |
| [`$effect`](#effect) | 値が変わるたびに動く処理（DOM の外とのやり取り） |
| [`$props`](#props) | 親から受け取る値 |
| [`$context`](#context) | 下にあるすべてのコンポーネントに値を渡す |

## `$state`

```ts
let count = $state(0)                 // number は f64
let n = $state<i32>(0)                // 整数（型の注釈で数の種類を選ぶ）
let name = $state("")
let user = $state<User | null>(null)
let todos = $state([{ id: 1, title: "A", done: false }])
```

- 読むと値、代入すると更新です。`count++`・`name = "Ada"` のように普通の変数と同じに書きます
- その値を読んでいるテンプレートの式・`$derived`・`$effect` だけが更新されます。コンポーネント全体を描き直すことはありません
- オブジェクトや配列は中まで追跡されます。`user.name = "Ada"`・`todos.push(…)`・`todos[i].done = true` も更新になります
- 数の種類は型の注釈で選びます（省略すると `f64`、`$state<i32>(0)` で整数）。WASM で動くときの型になります
- 更新はまとめて反映されます。同じ処理の中で何度代入しても、画面の更新は次のマイクロタスクで 1 回です

```wf live
<script lang="ts">
  let count = $state(0)
  let user = $state({ name: "Ada", tags: ["admin"] })
</script>

<button onclick={() => count++}>count：{count}</button>
<button onclick={() => (user.name = user.name === "Ada" ? "Grace" : "Ada")}>名前を替える</button>
<button onclick={() => user.tags.push("tag" + user.tags.length)}>タグを足す</button>
<p>{user.name}：{user.tags.join(", ")}</p>
```

**コンポーネントをまたいで共有する**：`.wf.ts` のモジュールのトップレベルで `$state` を作って export すると、読み込んだコンポーネントすべてが同じ値を共有します（[JavaScript から使う](/docs/using-from-js)）。

```ts
// store.wf.ts
export const counter = $state({ count: 0 })
export function increment() { counter.count++ }
```

**関数の中で使う**：`$state` と `$derived` は、コンポーネントや `.wf.ts` のモジュールの関数の中でも使えます。呼び出すたびに別々のものができ、外へはゲッターで渡します。

```ts
// counter.wf.ts
export function counter(start = 0) {
  let n = $state(start)
  const double = $derived(n * 2)
  return { get n() { return n }, get double() { return double }, add() { n++ } }
}
```

## `$derived`

```ts
let total = $derived(items.reduce((s, x) => s + x.price, 0))
let visible = $derived(todos.filter((t) => t.title.includes(query)))
```

- 式が読んだ値が変わると、計算し直します。読んでいない値が変わっても計算しません
- 値を読むところはほかの変数と同じです。計算のための関数呼び出しを書く必要はありません
- 同じ値を何か所で読んでも、計算は 1 回です
- 計算の中で値を書き換えたり、DOM を触ったりはしません（それは `$effect` で）

```wf live
<script lang="ts">
  let items = $state([
    { name: "ペン", price: 120, qty: 2 },
    { name: "ノート", price: 300, qty: 1 },
  ])
  let total = $derived(items.reduce((s, x) => s + x.price * x.qty, 0))
  let count = $derived(items.reduce((s, x) => s + x.qty, 0))
</script>

{#each items as it, i (it.name)}
  <p>{it.name} {it.price} 円 ×
    <button onclick={() => items[i].qty > 0 && items[i].qty--}>−</button>
    {it.qty}
    <button onclick={() => items[i].qty++}>＋</button>
  </p>
{/each}
<p><b>{count} 点・合計 {total} 円</b></p>
```

## `$derived.heavy`

```ts
let stats = $derived.heavy(summarize(rows))   // 最初の結果が届くまでは undefined
```

- `$derived` と同じく式から値を作りますが、計算を Web Worker（別スレッド）で行います。計算の間もメインスレッドは止まりません
- ブラウザでは、最初の結果が届くまで `undefined` です。2 回目以降の計算中は、直前に届いた結果を持ったままです
- 計算中に依存する値がまた変わったときは、古い結果を反映せず、終わったあとに最新の値で計算し直します
- Worker へ行けるのは、同じファイルの関数・アプリの `.ts` から import した関数・組み込みだけを使う式です。それ以外の式と、Worker が使えない環境では、メインスレッドで計算して次のタスクで反映します（`wingfold build` が理由を表示）
- サーバーレンダリングでは普通の `$derived` と同じく、その場の値が HTML に入ります
- 静的 JS・WebAssembly・動的 JS のどの実行方式でも使えます。詳しくは [Web Worker](/docs/workers)
- テンプレートでは `{stats?.count ?? "計算中…"}` のように、`undefined` のときの表示も書きます

## `$effect`

```ts
$effect(() => {
  document.title = `${count} 件`                 // count が変わるたびに動く
  const t = setInterval(tick, 1000)
  return () => clearInterval(t)                   // 次に動く前と、コンポーネントが消えるときに動く
})
```

- コンポーネントが画面に入ったあとに 1 回動き、その中で読んだ値が変わるたびにもう一度動きます
- 関数を返すと、それが後片付けになります。次に動く直前と、コンポーネントが消えるとき（`{#if}` で消えたときも）に呼ばれます
- 使う場面：`document.title`・タイマー・イベントの登録・`bind:this` で取った要素の操作・外部ライブラリとのやり取り・`localStorage` への保存
- 画面に出す値を作るだけなら `$derived` を使います
- サーバーレンダリングでは動きません（ブラウザがハイドレーションのあとに動かします）

```wf live
<script lang="ts">
  let running = $state(true)
  let seconds = $state(0)

  $effect(() => {
    if (!running) return
    console.log("開始")
    const t = setInterval(() => seconds++, 1000)
    return () => {
      clearInterval(t)
      console.log("後片付け")
    }
  })
</script>

<button onclick={() => (running = !running)}>{running ? "止める" : "動かす"}</button>
<p>{seconds} 秒</p>
```

Playground のコンソールを開いてボタンを押すと、止めるときに「後片付け」、動かすときに「開始」と出ます。`seconds` は `$effect` の中で直接読んでいない（`setInterval` の中で後から読む）ので、毎秒 `$effect` が動き直すことはありません。

- `$effect` の中で読んだ値を、同じ `$effect` の中で書き換えると、動き直しが止まらなくなります。読むだけの値と書く値を分けます

## `$props`

```ts
let { title, count = 0, onpick, children, ...rest }: {
  title: string
  count?: number
  onpick?: (id: number) => void
  children?: Snippet
  [key: string]: unknown
} = $props()
```

- 親が渡した属性を、分割代入で受け取ります。型の注釈がそのまま props の型になり、使う側の型チェックにも使われます
- `= 値` で、渡されなかったときの値を決められます
- `...rest` で残りをまとめて受け取り、`<button {...rest}>` のように子の要素へ渡せます
- 親が渡した値が変わると、その prop を読んでいる部分だけが更新されます
- 関数の props で親に知らせます（`onpick?.(id)`）。`dispatch` のような仕組みはありません
- タグの間の中身は `children`（`Snippet`）として届きます（[ブロック](/docs/blocks#snippet-と-render)）

## `$context`

```ts
// 上のコンポーネント
$context.set("theme", { get name() { return dark ? "dark" : "light" } })

// 下のコンポーネント（子・孫…）
const theme = $context.get<{ name: string }>("theme")
```

- `$context.set(キー, 値)` で、そのコンポーネントの下にあるすべてのコンポーネントに値を渡します。途中のコンポーネントで props をリレーする必要はありません
- `$context.get<型>(キー)` で受け取ります。見つからなければ `undefined` です
- `<script>` の初めの処理の中で呼びます（イベントの中などでは呼びません）
- 渡した値そのものは差し替わりません。変わる値を渡すときは、上の例のように getter を持つオブジェクトか、`$state` のオブジェクトを渡します
- サーバーレンダリングでも同じように届きます

関連：[ブロック](/docs/blocks)・[テンプレートの書き方](/docs/template-syntax)・[ランタイムの関数](/docs/runtime)
