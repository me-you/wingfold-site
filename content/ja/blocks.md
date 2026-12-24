---
description: "{#if}・{#each}・{#await}・{#snippet}・{@render} の書き方と、値が変わったときに何が描き直されるかをまとめたリファレンスです。"
---

ブロックは、マークアップの一部を条件・一覧・Promise に合わせて出し分ける書き方です。`{#名前 …}` で始めて `{/名前}` で閉じ、途中の区切りは `{:…}` で書きます。

| ブロック | 使う場面 |
|---|---|
| [`{#if}`](#if) | 条件で出し分ける |
| [`{#each}`](#each) | 一覧を繰り返す |
| [`{#await}`](#await) | Promise の結果を待つ |
| [`{#snippet}` と `{@render}`](#snippet-と-render) | マークアップに名前を付けて使い回す・コンポーネントに渡す |

コード例の右上の「Playground で動かす」を押すと、その例を Playground で開いて、書き換えながら動きを確かめられます。

## `{#if}`

```text
{#if 条件}
  …
{:else if 別の条件}
  …
{:else}
  …
{/if}
```

- 上から順に条件を調べ、最初に真になった部分だけを出します。どれも偽なら `{:else}` の部分（なければ何も出さない）
- `{:else if}` はいくつでも並べられます。`{:else}` は最後に 1 つだけ
- 条件の式は普通の TypeScript です（`a && b`・`list.length > 0`・`user?.admin` など）

```wf live
<script lang="ts">
  let score = $state(70)
</script>

<input type="range" min="0" max="100" bind:value={score} />
<p>{score} 点：
  {#if score >= 80}
    よくできました
  {:else if score >= 50}
    合格
  {:else}
    もう少し
  {/if}
</p>
```

**値が変わったときの動き**

- 出す部分が**同じまま**なら、作り直しません（中の `{score}` などの式だけが更新されます）
- 出す部分が**替わる**と、前の部分を消してから新しい部分を作ります。消した部分の中の `$effect` は後片付けが呼ばれ、中のコンポーネントの `$state` は捨てられます（もう一度出すと最初の値から）
- 入力欄の中身など、消えると困る状態は `{#if}` の外の `$state` に持たせます

## `{#each}`

```text
{#each 一覧 as 要素}…{/each}
{#each 一覧 as 要素, 添字}…{/each}
{#each 一覧 as 要素, 添字 (キー)}…{/each}
{#each 一覧 as 要素 (キー)}…{:else}空のとき{/each}
```

| 部分 | 書き方 |
|---|---|
| 一覧 | 配列、または繰り返せるもの（`Set`・`Map.values()` など。中で `Array.from` する）。`null`・`undefined` は空として扱う |
| 要素 | 名前、または分割代入（`{ id, title }`） |
| 添字 | 0 から始まる番号。省略できる |
| `(キー)` | 行を見分ける値（`todo.id` など）。付けないと警告 WF301 |
| `{:else}` | 一覧が空のときに出す部分。省略できる |

```wf live
<script lang="ts">
  let todos = $state([
    { id: 1, title: "牛乳を買う", done: false },
    { id: 2, title: "ドキュメントを読む", done: true },
  ])
  let next = 3
  let text = $state("")

  function add() {
    if (!text) return
    todos.push({ id: next++, title: text, done: false })
    text = ""
  }
</script>

<input bind:value={text} placeholder="やること" />
<button onclick={add}>追加</button>
<button onclick={() => (todos = [...todos].reverse())}>逆順</button>

<ul>
  {#each todos as todo, i (todo.id)}
    <li>
      <input type="checkbox" checked={todo.done} onchange={() => (todos[i].done = !todos[i].done)} />
      {i + 1}. {todo.title}
      <button onclick={() => todos.splice(i, 1)}>×</button>
    </li>
  {:else}
    <li>やることはありません</li>
  {/each}
</ul>
```

**キーがあるときと、ないときの違い**

- **キーあり**：前と同じキーの行は、その行の要素（DOM）をそのまま使い、位置だけを動かします。新しいキーの行は作り、なくなったキーの行は消します。並べ替えても、行の中の入力欄の文字やフォーカス、行の中のコンポーネントの状態は**その行に付いたまま**です
- **キーなし**：添字（0, 1, 2…）がキーの代わりになります。並べ替えると、行の要素は場所に残ったまま中身だけが入れ替わるので、入力途中の文字などが別の行に付いたように見えます。項目が並べ替わらない一覧なら、キーなしでも動きます
- 同じキーが 2 回出てきた場合、2 つ目は別の行として作られます。キーは一覧の中で重ならない値にします

**一覧を書き換えたときの描き直し**

- `todos.push(…)`・`todos.splice(…)`・`todos.sort(…)` などは並びの変化として伝わり、足した行・消した行・動いた行だけが変わります
- `todos[i].done = true` や `todos[i] = x` は、その行だけを描き直します
- `todos = todos.filter(…)` のように新しい配列を入れても、キーが同じ行は使い回されます
- 要素と添字は行の中で変わる値として扱われるので、行が動いて添字が変わると `{i + 1}` も更新されます

## `{#await}`

```text
{#await 値}
  待っている間
{:then 結果}
  決まったとき
{:catch エラー}
  失敗したとき
{/await}

{#await 値 then 結果}…{/await}     ← 待っている間は何も出さない
{#await 値 catch エラー}…{/await}  ← 失敗したときだけ出す
```

- 値が Promise なら、決まるまでは最初の部分、成功したら `{:then}`、失敗したら `{:catch}` を出します。`{:then}`・`{:catch}` はどちらも省略できます
- Promise でない値は、すぐに `{:then}` になります
- `{:then { name, age }}` のように分割代入もできます

```wf live
<script lang="ts">
  let job = $state<Promise<string> | string>("まだ何もしていません")
  let runs = 0

  function start(ok: boolean) {
    const n = ++runs
    job = new Promise<string>((resolve, reject) =>
      setTimeout(() => (ok ? resolve(`${n} 回目：成功`) : reject(new Error(`${n} 回目：失敗`))), 800),
    )
  }
</script>

<button onclick={() => start(true)}>成功させる</button>
<button onclick={() => start(false)}>失敗させる</button>

{#await job}
  <p>読み込み中…</p>
{:then v}
  <p>{v}</p>
{:catch e}
  <p style="color: crimson">{e.message}</p>
{/await}
```

**値が変わったときの動き**

- 値が別の Promise に替わると、前の Promise の結果は使いません。遅れて決まっても表示されないので、「古い結果が後から上書きする」ことが起きません（上の例でボタンを素早く 2 回押して確かめられます）
- サーバーレンダリングでは、Promise なら待っている間の部分を出します。ブラウザでも一度は待っている間の部分を出すので、サーバーの HTML をそのまま引き継げます
- 型チェック：`{:then u}` の `u` は Promise を解いた型（`Awaited<T>`）、`{:catch e}` の `e` は `any`

## `{#snippet}` と `{@render}`

```text
{#snippet 名前(引数: 型, …)}
  …
{/snippet}

{@render 名前(値, …)}
```

- `{#snippet}` は、マークアップのかたまりに名前を付けて、関数のように何度でも使えるようにします。書いた場所には何も出ません
- `{@render 名前(…)}` の場所に、その中身を描きます。引数は TypeScript と同じように型を付けられます
- `{#snippet}` はファイルの最上位（ほかのブロックや要素の外）に書きます

```wf live
<script lang="ts">
  let users = $state([
    { name: "Ada", role: "admin" },
    { name: "Grace", role: "editor" },
    { name: "Linus", role: "viewer" },
  ])
</script>

{#snippet badge(role: string)}
  <span style="padding: 0 6px; border-radius: 6px; background: {role === 'admin' ? '#fde68a' : '#e5e7eb'}">{role}</span>
{/snippet}

<ul>
  {#each users as u (u.name)}
    <li>{u.name} {@render badge(u.role)}</li>
  {/each}
</ul>
<button onclick={() => (users[0].role = users[0].role === "admin" ? "viewer" : "admin")}>Ada の役割を切り替える</button>
```

### コンポーネントに渡す（`children` と、名前付きの snippet）

コンポーネントのタグの間に書いた中身は、`children` という snippet としてコンポーネントに渡ります。名前を付けた snippet は、普通の props として渡します。

```wf
<!-- Card.wf -->
<script lang="ts">
  let { title, children, footer }: {
    title: string
    children?: Snippet
    footer?: Snippet<[number]>
  } = $props()
</script>

<section class="card">
  <h2>{title}</h2>
  {@render children?.()}
  {@render footer?.(3)}
</section>
```

```wf
<!-- 使う側 -->
<script lang="ts">
  import Card from "./Card.wf"
</script>

{#snippet foot(count: number)}
  <small>{count} 件</small>
{/snippet}

<Card title="お知らせ" footer={foot}>
  <p>この中身が children になります</p>
</Card>
```

- 型は `Snippet`（引数なし）、`Snippet<[number]>`（引数の型を配列で書く）
- 渡されないかもしれない snippet は `?:` にして、`{@render children?.()}` のように `?.` で呼びます
- Svelte の `<slot>` の代わりです（`<slot>` は WF501）

## Wingfold にないブロック

ほかのフレームワークにある次の書き方は、Wingfold にはありません。書くとエラー（WF001）になり、直し方が表示されます。

| 書き方 | 代わりに |
|---|---|
| `{@html 文字列}` | HTML の文字列は差し込めません。要素で組み立てます |
| `{@const x = …}` | `<script>` の `$derived` か関数で値を作ります |
| `{#key 値}` | `{#if}` で出し直すか、`{#each}` のキーを使います |
| `{@debug x}` | `$effect(() => console.log(x))` |

関連：[テンプレートの書き方](/docs/template-syntax)・[ルーン](/docs/runes)・[API 早見表](/docs/api)
