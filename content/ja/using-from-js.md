---
description: JavaScript からコンポーネントをマウント・削除し、外から props を変え、コールバックを受け取り、.wf.ts で状態を共有し、React・Vue のアプリの中で使う方法。
---

ここにある内容は、バンドラーのあり・なしに関係なく同じように動く。例ではビルドしたファイル（`dist-wf/…`、[アプリに組み込む](/docs/setup)を参照）を読み込んでいる。

## mount と destroy

```js
import { mount } from "@wingfold/runtime";
import Greet from "../dist-wf/Greet.js";

const target = document.getElementById("greet");
const app = mount(Greet, target, { name: "Ada" });

// 取り除く：ノードが消え、$effect の後片付けと onDestroy が動く
app.destroy();
```

- コンポーネントは `target` の中にすでにあるものの**後ろ**に足される。仮の中身を置き換えるなら先に空にする（`target.textContent = ""`）
- `props` はコンポーネントが prop を読むときに読まれる。ただのオブジェクトなら、あとでオブジェクトを書き換えても表示は変わらない。getter を使う（次の節）か、マウントし直す

## 外から props を変える

`mount_props` は各 prop を関数で受け取る。関数がシグナルを読んでいれば、そのシグナルが変わったときにコンポーネントが更新される。

```js
import { mount_props, state, get, set } from "@wingfold/runtime";
import Greet from "../dist-wf/Greet.js";

const name = state("Ada");

mount_props(Greet, document.getElementById("greet"), {
  name: () => get(name),
});

set(name, "Grace"); // <p> が "Hello, Grace!" になる（ほかは描き直されない）
```

- `state(v)` がシグナルを作り、`get(s)` が読み、`set(s, v)` が書く。`$state` がコンパイルされた先もこれ
- 更新は変更のあとのマイクロタスクでまとめて反映される（`set` を何度呼んでも更新は 1 回）。DOM を測る前などすぐ反映したいときは `flush()`
- 変わらない prop も、定数を返す getter にすればよい：`title: () => "Docs"`

## コールバック（コンポーネントから外への通知）

コンポーネントは関数の props で外に知らせる。親コンポーネントが渡すときと同じ。

```wf
<!-- src/Greet.wf -->
<script lang="ts">
  let { name, onpick }: { name: string; onpick?: (n: string) => void } = $props()
</script>

<p>Hello, {name}!</p>
<button onclick={() => onpick?.(name)}>pick</button>
```

```js
mount(Greet, el, { name: "Ada", onpick: (n) => console.log("picked", n) });

// mount_props なら、getter が関数を返す：
mount_props(Greet, el, { name: () => get(name), onpick: () => (n) => console.log("picked", n) });
```

- Wingfold に `dispatch` やカスタムイベントの仕組みはない。コールバックは普通の props で、ほかの props と同じく型チェックされる
- ページのほかの部分が聞いている DOM イベントを出したいなら、コールバックやコンポーネントの中で `element.dispatchEvent(new CustomEvent(…))` を呼ぶ

## `.wf.ts` で状態を共有する

`.wf.ts` のモジュールでは、トップレベルでルーンを使える。読み込んだコンポーネントはすべて同じ状態を共有し、素の JavaScript からも読み込める。

```ts
// src/lib/store.wf.ts
export const counter = $state({ count: 0 });

export function increment() {
  counter.count++;
}
```

```wf
<!-- src/App.wf -->
<script lang="ts">
  import { counter, increment } from "./lib/store.wf.ts"
</script>

<p>count: {counter.count}</p>
<button onclick={increment}>+1</button>
```

```js
// main.js：コンポーネントの外
import { mount, effect, get } from "@wingfold/runtime";
import App from "../dist-wf/App.js";
import { counter, increment } from "../dist-wf/lib/store.js";

mount(App, document.getElementById("app"));

increment();                       // コンポーネントは "count: 1" になる
console.log(get(counter).count);   // 1

effect(() => {
  // すぐに 1 回動き、counter が変わるたびに（コンポーネントからでもここからでも）動く
  document.title = `count: ${get(counter).count}`;
});
```

- `.wf`・`.wf.ts` の中では `counter.count` をそのまま読み書きできる。Vanilla JS ではエクスポートはシグナルそのものなので、`get(counter)` で読み、変更はモジュールがエクスポートする関数を通す（書き込みがすべてコンパイル済みのコードを通るようにするため）
- コンポーネントの外で呼んだ `effect(fn)` は、ページがある間ずっと動く
- 既存のコードと Wingfold をつなぐ方法でもある。既存のコードが関数を呼び、コンポーネントがその状態を表示するストアのモジュールを作る

## React・Vue のアプリの中で使う

Wingfold のコンポーネントを、ほかのフレームワークで作ったアプリの一部にできる。ホストのコンポーネントが現れたらマウントし、消えたら destroy する。

```jsx
// React
import { useEffect, useRef } from "react";
import { mount_props, state, get, set } from "@wingfold/runtime";
import Chart from "../dist-wf/Chart.js";

export function WingfoldChart({ points }) {
  const el = useRef(null);
  const props = useRef(null);
  useEffect(() => {
    props.current = state(points);
    const app = mount_props(Chart, el.current, { points: () => get(props.current) });
    return () => app.destroy();
  }, []);
  useEffect(() => {
    if (props.current) set(props.current, points);
  }, [points]);
  return <div ref={el} />;
}
```

```vue
<!-- Vue -->
<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { mount_props, state, get, set } from "@wingfold/runtime";
import Chart from "../dist-wf/Chart.js";

const props = defineProps(["points"]);
const el = ref(null);
const points = state(props.points);
let app;
onMounted(() => (app = mount_props(Chart, el.value, { points: () => get(points) })));
watch(() => props.points, (v) => set(points, v));
onBeforeUnmount(() => app?.destroy());
</script>

<template><div ref="el"></div></template>
```

- `<div>` はホストのフレームワークのもの、その中身は Wingfold のもの。同じ要素に両方が描かないようにする
- props の変化はシグナルを通るので、Wingfold 側はマウントし直さずに、それに関わる部分だけを更新する
- 逆向き（Wingfold のコンポーネントの中に React・Vue のコンポーネント）は `@wingfold/runtime/react`・`@wingfold/runtime/vue`。[npm ライブラリの利用](/docs/npm-libraries)を参照
- Vue・React のコンポーネントを丸ごと Wingfold に移すなら[Vue・React からの移行](/docs/migration)

## エントリーファイルの型

ビルドした `.js` には型宣言が付かない。エントリーが TypeScript の場合：

- `tsconfig.json` に `"allowJs": true` があれば、`import App from "../dist-wf/App.js"` が型チェックを通る（`mount` を呼ぶところでは props はチェックされない）
- コンポーネントそのものと、コンポーネント同士の使い方は `wingfold check src --types` が完全にチェックする（[型チェック](/docs/type-checking)）

## このページで使うランタイムの関数

| 関数 | 働き |
|---|---|
| `mount(コンポーネント, target, props?)` | `target` にコンポーネントを足す。`{ destroy() }` を返す |
| `mount_props(コンポーネント, target, getters)` | 同じことを、各 prop を関数で渡して行う（props は読んだシグナルに追従する） |
| `hydrate(コンポーネント, target, props?)` / `hydrate_props(…)` | サーバーで描いた HTML を引き継ぐ（[サーバーレンダリング](/docs/server-rendering)） |
| `state(v)`・`get(s)`・`set(s, v)` | シグナルを作る・読む・書く |
| `effect(fn)` | `fn` をすぐに動かし、読んだシグナルが変わるたびに動かし直す。`fn` は後片付けの関数を返してよい |
| `untrack(fn)` | `fn` の中でシグナルを読んでも、依存にしない |
| `flush()` | 保留中の更新をすぐ反映する（ふだんは変更のあとのマイクロタスクで反映される） |
