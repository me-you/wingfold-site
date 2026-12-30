---
description: マークアップに値を書く方法、属性・イベント・クラスの切り替え・bind: の書き方と動きをまとめたリファレンスです。
---

`.wf` のマークアップは HTML に、`{…}` で TypeScript の式を足したものです。ここでは要素と属性まわりの書き方をまとめます。条件や繰り返しは [ブロック](/docs/blocks)、`$state` などは [ルーン](/docs/runes) を見てください。

| 書き方 | 働き |
|---|---|
| [`{式}`](#テキスト) | 値を文字として出す |
| [`属性={式}`・`"a {b}"`・`{名前}`・`{...obj}`](#属性) | 属性に値を入れる |
| [`onclick={関数}`](#イベント) | イベントを受け取る |
| [`class:名前={条件}`](#クラスの切り替え) | クラスを付け外しする |
| [`bind:value`・`bind:checked`・`bind:this`](#bind) | 入力欄や要素と変数を結び付ける |
| [`<Comp a={…} />`](#コンポーネントを使う) | コンポーネントを置いて props を渡す |

## テキスト

```wf live
<script lang="ts">
  let name = $state("Ada")
  let items = $state(["りんご", "みかん"])
</script>

<input bind:value={name} />
<p>こんにちは、{name.toUpperCase()} さん（{name.length} 文字）</p>
<p>{items.length} 個：{items.join("・")}</p>
```

- `{式}` の値を文字として出します。`<` などはそのまま文字になり、HTML としては解釈されません
- `null`・`undefined` は何も出しません
- 式が読んだ値（`$state` など）が変わると、その場所の文字だけが変わります。要素の子が `{式}` 1 つだけなら、その要素の `textContent` を直接書き換えます

## 属性

```wf
<img src={url} alt="写真：{title}" />     <!-- 式・文字列の中の式 -->
<input disabled={busy} />                  <!-- false・null・undefined なら属性を付けない -->
<a {href}>リンク</a>                        <!-- href={href} の省略形 -->
<button {...rest}>OK</button>              <!-- オブジェクトの中身を属性やハンドラとして広げる -->
```

- `属性={式}`：式の値を属性に入れます。`false`・`null`・`undefined` のときは属性を付けません。`true` なら値なしで付けます（`disabled` など）
- `"…{式}…"`：文字列の中に式を混ぜられます
- `{名前}`：属性名と変数名が同じなら省略できます
- `{...obj}`：オブジェクトのキーと値を属性として広げます。`onclick` などの関数はハンドラになります。同じ名前は、後ろに書いたものが優先です。`$props()` の残り（`...rest`）を子の要素に渡すときによく使います
- 値が変わると、その属性だけを書き換えます

## イベント

```wf live
<script lang="ts">
  let count = $state(0)
  let last = $state("")

  function onKey(e: KeyboardEvent) {
    last = e.key
  }
</script>

<button onclick={() => count++}>クリック：{count}</button>
<input onkeydown={onKey} placeholder="キーを押す" />
<p>最後に押したキー：{last}</p>
```

- `on` ＋ イベント名（すべて小文字）の属性に関数を渡します：`onclick`・`oninput`・`onchange`・`onkeydown`・`onsubmit` など
- 関数はイベントを受け取ります。型チェックでは DOM の型が付きます（`onclick` なら `PointerEvent`、`onkeydown` なら `KeyboardEvent`）
- `preventDefault()` などは関数の中で呼びます：`onsubmit={(e) => { e.preventDefault(); save() }}`
- `onclose`・`onload`・`onscroll` のようにバブルしないイベントや、独自のイベントも同じように書けます
- `event.currentTarget` は、ハンドラを書いた要素です
- サーバーで描いた画像の `onload`・`onerror` は、ページが動き始める前に読み込みが終わると呼ばれません。`bind:this` で受けた要素の `img.complete` を `$effect` で確かめます
- Svelte の `on:click` は使えません（WF502）。コンポーネントから外へ知らせるときは、関数を props として渡します（`onpick={…}`）

## クラスの切り替え

```wf live
<script lang="ts">
  let done = $state(false)
  let active = $state(true)
</script>

<label><input type="checkbox" bind:checked={done} /> done</label>
<label><input type="checkbox" bind:checked={active} /> active</label>

<p class="item" class:done={done} class:active>サンプルの行</p>

<style>
  .item { padding: 6px 10px; border-radius: 8px; border: 1px solid #ccc }
  .done { text-decoration: line-through; opacity: .6 }
  .active { border-color: #7c3aed; background: #f5f3ff }
</style>
```

- `class:名前={条件}`：条件が真のときだけクラスを付けます
- `class:active` は `class:active={active}` の省略形です
- 元の `class="…"` と合わせて 1 つの `class` 属性にまとめるので、サーバーレンダリング・ハイドレーション・どの出力先でも同じ結果になります

## `bind:`

`bind:` は、入力欄などの値と `$state` の変数を両方向に結び付けます。入力すると変数が変わり、変数を書き換えると入力欄も変わります。

```wf live
<script lang="ts">
  let name = $state("")
  let agree = $state(false)
  let input = $state<HTMLInputElement | null>(null)
</script>

<input bind:this={input} bind:value={name} placeholder="名前" />
<label><input type="checkbox" bind:checked={agree} /> 同意する</label>

<p>名前：{name || "（未入力）"}・同意：{agree ? "はい" : "いいえ"}</p>
<button onclick={() => { name = ""; input?.focus() }}>クリアしてフォーカス</button>
```

| 書き方 | 結び付くもの |
|---|---|
| `bind:value={x}` | `<input>`・`<textarea>`・`<select>` の値 |
| `bind:checked={x}` | チェックボックスのオン・オフ |
| `bind:this={el}` | 要素そのもの（`$state<HTMLInputElement \| null>(null)` などで受ける） |

- `bind:` に渡せるのは `$state` の変数名だけです。`bind:value={form.name}` のような式は書けません（WF404）。`$state` でない変数は WF102
- `bind:this` は描画したときに要素が入り、`{#if}` などで要素が消えると `null` に戻ります。`$effect` は描画のあとに動くので、フォーカスや大きさの測定はそこで行います
- `bind:this` はコンポーネント（`<Card bind:this>`）には使えません（WF502）。サーバーレンダリングでは何もしません
- Svelte の `bind:group` はありません（WF502）。ラジオボタンは `checked={…}` と `onchange` で書きます

## コンポーネントを使う

```wf
<script lang="ts">
  import Greeting from "./Greeting.wf"
  let who = $state("Ada")
</script>

<Greeting name={who} onpick={(n) => console.log(n)} />
<Greeting {...{ name: "Grace" }} />
```

- 大文字で始まるタグはコンポーネントです。`<script>` で `import` します
- 属性が props になります。書き方は要素の属性と同じ（`{name}` の省略形や `{...obj}` も使えます）
- 渡した式が読む値が変わると、その prop を読んでいる部分だけが更新されます（コンポーネント全体は作り直しません）
- タグの間の中身は `children` として渡ります（[`{#snippet}` と `{@render}`](/docs/blocks#snippet-と-render)）

## そのほか

- `<!-- コメント -->` はそのまま書けます
- `<style>` はそのコンポーネントの中だけに効きます。全体に効かせる部分は `:global(.name)` で書きます
- `<script host>` に書いたコードは、出力先にかかわらず常に JavaScript で動きます（`fetch`・DOM・外部ライブラリなど）

関連：[ブロック](/docs/blocks)・[ルーン](/docs/runes)・[コンポーネント](/docs/components)
