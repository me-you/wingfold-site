---
description: "@wingfold/runtime の関数（mount・mount_props・hydrate・state・get・set・effect・untrack・flush）の引数・戻り値・動きと例です。"
---

`@wingfold/runtime` は、ビルドしたコンポーネントを JavaScript から動かすための関数をまとめたものです。`.wf` の中では `$state` などのルーンを使うので、ふだんはここにある関数を直接呼ぶ必要はありません。コンポーネントをページや別のフレームワークに組み込むとき、コンポーネントの外で状態を扱うときに使います。

```js
import { mount, mount_props, hydrate, state, get, set, effect, untrack, flush } from "@wingfold/runtime";
```

ランタイムはいくつかの入口に分かれていて、アプリはコンポーネントが使う分だけを読み込みます。import はコンパイラが書くので、バンドラーでは設定は要りません（import map で使うときの書き方は[バンドラーと素のページ](/docs/bundlers)）。

| 入口 | 中身 |
|---|---|
| `@wingfold/runtime` | 依存の追跡、DOM の更新、ブロック、ハイドレーション（このページの関数） |
| `@wingfold/runtime/engine` | 静的 JS と WebAssembly のコンポーネントが使う部分 |
| `@wingfold/runtime/engine-worker` | `<script worker>` のコンポーネントが使う部分 |
| `@wingfold/runtime/heavy` | `$derived.heavy` が使う部分 |
| `@wingfold/runtime/spa`・`/spa/testing` | [SPA ルーター](/docs/spa-router)と、ルーターなしで表示中のルートを決めるテスト用の関数 |
| `@wingfold/runtime/testing` | [テスト](/docs/testing)でコンポーネントを描く `render` |
| `@wingfold/runtime/server` | `wingfold build --ssr` でビルドしたコンポーネントの[サーバーレンダリング](/docs/server-rendering) |
| `@wingfold/runtime/react`・`/vue` | Wingfold の中で React・Vue のコンポーネントを使う（[npm のライブラリ](/docs/npm-libraries)） |

| 関数 | 働き |
|---|---|
| [`mount`](#mount) | コンポーネントを要素の中に描く |
| [`mount_props`](#mountprops) | props を関数で渡して描く（外から変えられる） |
| [`hydrate`・`hydrate_props`](#hydratehydrateprops) | サーバーで描いた HTML を引き継ぐ |
| [`state`・`get`・`set`](#stategetset) | シグナル（変わる値）を作る・読む・書く |
| [`effect`](#effect) | 読んだシグナルが変わるたびに関数を動かす |
| [`untrack`](#untrack) | 依存にせずに読む |
| [`flush`](#flush) | 保留中の更新をすぐ反映する |

## `mount`

```ts
mount(Component, target: Element, props?: Record<string, unknown>): { destroy(): void }
```

- `target` の中の**最後**にコンポーネントを足します。中にあるものは消しません（仮の中身を置き換えるなら、先に `target.textContent = ""`）
- `props` はただのオブジェクトです。あとでオブジェクトを書き換えても表示は変わりません（変えたいときは `mount_props`）
- 戻り値の `destroy()` で取り除きます。ノードが消え、`$effect` の後片付けが動きます

```js
import { mount } from "@wingfold/runtime";
import Greet from "./dist-wf/Greet.js";

const app = mount(Greet, document.getElementById("greet"), { name: "Ada" });
// …
app.destroy();
```

## `mount_props`

```ts
mount_props(Component, target: Element, props: Record<string, () => unknown>): { destroy(): void }
```

- `mount` と同じですが、各 prop を**値を返す関数**で渡します
- 関数の中でシグナルを読んでいれば、そのシグナルを `set` したときに、その prop を使っている部分だけが更新されます
- 変わらない prop は定数を返す関数にします：`title: () => "Docs"`。関数の prop（コールバック）は、関数を返す関数にします：`onpick: () => (id) => …`

```js
import { mount_props, state, get, set } from "@wingfold/runtime";
import Greet from "./dist-wf/Greet.js";

const name = state("Ada");
mount_props(Greet, document.getElementById("greet"), {
  name: () => get(name),
  onpick: () => (n) => console.log("picked", n),
});

set(name, "Grace"); // 名前の部分だけが "Grace" になる
```

## `hydrate`・`hydrate_props`

```ts
hydrate(Component, target: Element, props?: Record<string, unknown>): { destroy(): void }
hydrate_props(Component, target: Element, props: Record<string, () => unknown>): { destroy(): void }
```

- サーバーで描いた HTML（`<!--[-->…<!--]-->` で囲まれた部分）を作り直さずに使い、イベントと更新をつなぎます
- props はサーバーで描いたときと同じ値を渡します。違うと、表示が食い違います
- `hydrate` と `hydrate_props` の違いは、`mount` と `mount_props` の違いと同じです
- サーバー側の描き方は [サーバーレンダリング](/docs/server-rendering)。Kit を使うときは Kit が呼ぶので、自分で呼ぶ必要はありません

## `state`・`get`・`set`

```ts
state<T>(value: T): Signal<T>
get<T>(signal: Signal<T>): T
set<T>(signal: Signal<T>, value: T): T
```

- `state(v)` がシグナルを作り、`get(s)` が読み、`set(s, v)` が書きます。`.wf` の `$state` がコンパイルされた先もこれです
- `effect` やコンポーネントの中で `get` したシグナルは、`set` されると、それを読んだところが更新されます
- 更新はまとめて反映されます。`set` を何度呼んでも、画面の更新は次のマイクロタスクで 1 回です
- `.wf.ts` が export した `$state` は、Vanilla JS からはシグナルとして見えます。`get(counter).count` のように読み、書き換えはそのモジュールが export する関数を通します

```js
import { state, get, set, effect } from "@wingfold/runtime";

const count = state(0);
effect(() => console.log("count =", get(count)));   // すぐに "count = 0"

set(count, 1);
set(count, 2);   // 次のマイクロタスクで "count = 2" が 1 回だけ出る
```

## `effect`

```ts
effect(fn: () => void | (() => void)): void
```

- `fn` をすぐに 1 回動かし、その中で `get` したシグナルが変わるたびに動かし直します
- `fn` が関数を返すと、次に動く前にそれを後片付けとして呼びます
- コンポーネントの外で呼んだ `effect` は、ページがある間ずっと動きます。コンポーネントの中では `$effect` を使います（コンポーネントが消えると止まります）

## `untrack`

```ts
untrack<T>(fn: () => T): T
```

- `fn` の中でシグナルを読んでも、いま動いている `effect` の依存にしません。`fn` の戻り値をそのまま返します
- 「この値が変わったときは動き直さなくてよいが、動くときは最新の値を使いたい」ときに使います

```js
effect(() => {
  const q = get(query);                       // query が変わると動き直す
  const page = untrack(() => get(pageSize));  // pageSize が変わっても動き直さない
  search(q, page);
});
```

## `flush`

```ts
flush(): void
```

- 保留中の更新を、マイクロタスクを待たずにすぐ反映します
- `set` の直後に DOM の大きさを測るときや、テストで表示を確かめるときに使います

```js
set(items, [...get(items), next]);
flush();
list.lastElementChild.scrollIntoView();   // 足した行がもう DOM にある
```

## ほかのモジュール

| モジュール | 中身 | 詳しく |
|---|---|---|
| `@wingfold/runtime/server` | サーバーレンダリング（`--ssr` の出力が使う） | [サーバーレンダリング](/docs/server-rendering) |
| `@wingfold/runtime/spa` | `createRouter`・`lazy`・`route()`・`isActive()`・`navigate()` | [SPA ルーター](/docs/spa-router) |
| `@wingfold/runtime/router` | Kit のルーター：`navigate(href)`・`refresh()` | [レイアウトと画面遷移](/docs/routing) |
| `@wingfold/runtime/react`・`/vue` | コンポーネントの中に React・Vue のコンポーネントを置く | [npm ライブラリの利用](/docs/npm-libraries) |
| `@wingfold/runtime/table` | TanStack Table をつなぐ | [npm ライブラリの利用](/docs/npm-libraries) |

関連：[JavaScript から使う](/docs/using-from-js)・[ルーン](/docs/runes)・[API 早見表](/docs/api)
