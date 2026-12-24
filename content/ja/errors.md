---
description: wingfold check・wingfold kit dev・wingfold convert が出す診断コードの一覧と、原因・直し方です。
---

`wingfold check`・`wingfold kit dev`・`wingfold convert` は、問題をコード付きで知らせます。どのメッセージにも直し方を示す `help` が付きます。`wingfold check --json` を使うと、同じ内容を JSON（`file`・`line`・`column`・`severity`・`code`・`message`・`help`）で受け取れます。

| 範囲 | 内容 |
|---|---|
| WF0xx | 構文エラー |
| WF1xx | リアクティブな値（`$state`・`$props`・`bind:`） |
| WF2xx | パフォーマンスの注記：WASM ではなく JS で動く部分 |
| WF3xx | リスト |
| WF4xx | JS 出力で扱えない書き方 |
| WF5xx | Wingfold にない Svelte の書き方 |
| WF6xx | Rust サーバー |
| WF7xx | `wingfold convert`（Vue・React） |
| TS… | TypeScript の型エラー（`--types` を付けたとき） |

## 構文（WF0xx）

### WF001

**エラー** · マークアップの構文エラーです。

閉じていないタグ、壊れた属性、Wingfold にない書き方はここに入ります。次の 3 つの Svelte の書き方は意図的に WF001 にしていて、`help` に直し方が付きます。

| Wingfold にないもの | 代わりの書き方 |
|---|---|
| `{@html s}` | テンプレートで要素を組み立てる |
| `{@const x = …}` | `$derived` の値か関数 |
| `{#key k}` | 不要（同じ要素がそのまま更新されます） |

### WF002

**エラー** · `<script>` または `<script host>` の構文エラーです。パーサーのメッセージが、`.wf` ファイル上の位置とともに表示されます。

### WF003

**エラー** · テンプレートの式（`{…}`、属性の値、イベントハンドラー）の構文エラーです。

## リアクティブな値（WF1xx）

### WF101

**エラー** · `<script host>` の中で `$state` などのルーンを使っています。

`<script host>` は、常に JS で動くコード（fetch、DOM の読み取り、ほかのライブラリ）を書く場所です。リアクティブな値は `<script>` に書きます。`<script host>` からは、値を読むことと更新を頼むことができます。

```wf
<script lang="ts">
  let items = $state<Item[]>([])
</script>

<script lang="ts" host>
  // 誤り: let items = $state([])
  export async function load() {
    return (await fetch("/api/items")).json()
  }
</script>
```

### WF102

**エラー** · `bind:` に `$state` ではないものを渡しています。

`bind:value`・`bind:checked`・`bind:this` は変数に値を書き戻すため、`<script>` で宣言した `$state` である必要があります。

```wf
<script lang="ts">
  let query = $state("")
</script>

<input bind:value={query} />
```

### WF103

**エラー** · `$props()` を分割代入で受け取っていません。`let { a, b } = $props()` と書きます。

### WF104

**エラー** · `$state` や `$derived` を 1 つの変数で受け取っていません。値ごとに 1 つずつ宣言します（`let count = $state(0)`）。`return { n: $state(0) }` やクラスのフィールドのように、変数を通さずに直接渡した場合も出ます。先に変数に入れ、ゲッターで渡してください（`{ get n() { return n } }`）。

### WF105

**エラー** · コンパイラが使う名前（`$`・`$engine`・`$t0` など）を付けています。別の名前にしてください（`import jQuery from "jquery"`、`import { $ as query } from "./dom.js"`）。`$store` や `$el` のような名前は使えます。

### WF106

**エラー** · `<script>` の中で値を `export` しています。`<script>` はコンポーネントを使うたびに実行されます。ほかのファイルで使うものは `.ts`（`$state` や `$derived` は `.wf.ts`）か `<script host>` に書いてください。型は `export` できます。`<script host>` では `export default` だけがエラーです（`.wf` のデフォルトの `export` はコンポーネント自身のため）。

## パフォーマンスの注記（WF2xx）

重大度は警告ですが、問題ではなくビルドも止まりません。コンポーネントのどの部分が WASM ではなく JS で動くか、その理由を示します。`wingfold check --perf` か `--explain` のときだけ表示されます（通常の `check` と、フラグなしの `--json` には出ません）。直す必要はなく、より多くの処理を WASM で動かしたいときに読んでください。

### WF201

**警告** · 派生値が JS で計算されます。理由はメッセージに表示されます。依存関係が JS を通ると、伝播を WASM の中に留められません。JS が必要な処理を `<script host>` の関数に移し、その結果を `$state` に入れてください。

### WF202

**警告** · `<script>` の関数が JS で動きます（`await` を使っている、`<script host>` の関数を呼んでいる、など）。理由はメッセージに表示されます。

### WF203

**警告** · `<script host>` の関数が WASM でも動かせます。`<script>` に移すと、境界をまたがずに WASM で動きます。

### WF204

**警告** · WASM で表せない型の値なので、JS 側で持ちます。WASM で扱える型（`i32`・`f64`・`boolean`・`string`・構造体、またはそれらの配列）にすると、WASM 側で管理されます。

## リスト（WF3xx）

### WF301

**警告** · `{#each}` にキーがありません。

キーを付けると、並べ替えたときに DOM ノードが書き直されず、再利用されて移動します。

```wf
{#each items as item (item.id)}
  <li>{item.name}</li>
{/each}
```

## JS 出力（WF4xx）

### WF401

**エラー** · `<script>` または `<script host>` を JS に変換できません。理由はメッセージに表示されます。

### WF402

**エラー** · 外側のブロックの値を使うスニペットが、ファイルの最上位にありません。今のところ JS 出力では、こうしたスニペットはコンポーネントの最上位に置く必要があります。

### WF403

**エラー** · 生成した JS モジュールが正しくありません。コンパイラの不具合です。`help` に生成されたコードが入っているので、コンポーネントを添えて Issue を作成してください。

### WF404

**エラー** · `bind:` に変数名ではなく式を渡しています。`bind:value={form.name}` ではなく `bind:value={name}` と書きます。

### WF405

**エラー** · コンポーネントの外（`.wf.ts` ファイルなど）で `$props()` を使っています。props は `.wf` コンポーネントにしかありません。

### WF406

**エラー** · `<script lang="ts" worker>` のコンポーネントを Worker で動かせません。原因は次の 2 つです。

- WASM にできる計算がない（`worker` は、コンポーネントの WASM の部分を Worker で動かす指定です）。Worker が要らなければ `worker` を外します。WASM にならない理由は `wingfold build --wasm` で確かめられます
- JS のまま動く関数が、WASM の値を書いた直後に WASM の `$derived` を読んでいる。Worker はその関数が終わったあとに派生値を計算するので、古い値を読むことになります。その関数を `<script>` に移して WASM で動くようにするか、値を `$effect` で読みます

詳しくは [Web Worker](/docs/workers) を参照してください。

## Svelte の書き方（WF5xx）

Wingfold は Svelte に似ているため、Svelte の記憶をもとに書いたコードは、人が書いても AI が書いても、正しく見えて動かないことがあります。こうしたコードをコンパイル時に止め、`help` で Wingfold での書き方を示します。

### WF501

**エラー** · Svelte の要素（`<slot>`・`<svelte:head>`・`<svelte:window>` など）です。

| Svelte | Wingfold |
|---|---|
| `<slot />` | `children: Snippet` と `{@render children()}` |
| `<svelte:head>` | `+page.ts` の `title()`・`meta()`・`links()` |
| `<svelte:window onkeydown>` | `$effect` の中で `addEventListener`（返す関数で解除） |

### WF502

**エラー** · Svelte のディレクティブ（`on:`・`style:`・`transition:`・`use:`・`let:`・`bind:group`、コンポーネントへの `bind:this`）です。

| Svelte | Wingfold |
|---|---|
| `on:click={f}` | `onclick={f}` |
| `style:color={c}` | `style="color: {c}"` |
| `transition:`・`animate:` | CSS のトランジションと `class:` |
| `use:action` | `$effect` |
| `bind:group`・`bind:innerHTML` | `bind:value`・`bind:checked`・`bind:this` のみ |
| `<Card bind:this>` | コールバックを props で渡す（コンポーネントは bind できません） |

### WF503

**エラー** · Svelte のルーンと構文（`export let`・`$:`・`$bindable`・`$derived.by`・`$inspect`、`svelte` からの import など）です。

| Svelte | Wingfold |
|---|---|
| `export let x` | `let { x } = $props()` |
| `$: y = x * 2` | `let y = $derived(x * 2)` |
| `$derived.by(() => …)` | `$derived(式)` |
| `$inspect(x)` | `$effect(() => console.log(x))` |
| `svelte` の `onMount` | `$effect` |
| ストア（`writable`） | `.wf.ts` ファイルの `$state` |

## Rust サーバー（WF6xx）

### WF601

**エラー** · Rust サーバーを使うとき、コンポーネントのサーバーレンダリングを Rust に変換できません。

Rust でサーバーレンダリングするために、サーバーが必要とする式（props、`$state` の初期値、`$derived`、テンプレートと、そこから呼ぶ関数）を Rust に変換します。`Promise`・任意の npm の関数（`@wingfold/runtime/table` の表は除く）・配列の `[...a]`・`toLocaleDateString` の書式オプション・表の列のグループなどは変換できません。理由はメッセージに表示されます。

イベントハンドラーや `$effect` はサーバーでは使わないので、何を書いても構いません。コンポーネントをブラウザだけで描画するには、次のように書きます。

```wf
<script lang="ts" ssr="client">
  // ブラウザだけで描画（TypeScript のサーバーでも使えます）
</script>
```

## wingfold convert（WF7xx）

`wingfold convert` は `.vue`・`.jsx`・`.tsx` を `.wf` に変換します。そのまま変換できなかったところを知らせます。

### WF701

**警告** · 完全には同じでない、近い形に変換しました。動作を確認してください。例えば `watch(src, cb)` は最初の 1 回を飛ばす `$effect` に、`useId` はランダムな id になります（サーバーとブラウザで値が変わるため、id は props で渡してください）。

### WF702

**エラー** · 変換できません（render 関数、カスタムディレクティブ、`v-html`、クラスコンポーネント、カスタムフック、`forwardRef` など）。出力のその場所に `TODO` コメントが入ります。

### WF703

**警告** · Wingfold がそのままでは扱わない CSS です（Sass、CSS Modules、`:deep()`、CSS ファイルの import）。

### WF704

**警告** · Wingfold に対応するものがない import です（vue-router、Pinia、React Query など）。代わりに Kit のルーター、`.wf.ts` ファイルの `$state`、`load` を使います。

## Kit の設定

### KIT

**エラー** · `app/wf.json` か `app/i18n/*.json` に誤りがあり、生成ファイル（`$env.ts`・`$i18n.ts` など）を書けません。`wingfold check --types` が表示します。メッセージが示す設定を直します。
