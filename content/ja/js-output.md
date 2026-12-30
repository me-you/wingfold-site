---
description: JS 出力の中身と、今のところできないことです。
---

このページは、依存関係を**実行時に追跡する JS**（動的 JS）の話です。`--dynamic-js` で出力され、自動選択では、レコードの一覧を持たないコンポーネントと、JS の関数が配列を書き換えるコンポーネントで使われます。WASM 版との比較の基準にもなります。

レコードの一覧に自動で選ばれる**静的 JS** は、どの値がどの値に依存し、どの順で更新するかをビルド時に決めておき、実行時には依存関係を追いません（[出力の選び方](/docs/choosing-output)）。テンプレートの扱い（下の `<template>` の複製、イベントの委譲、`{#each}` のキー）は 2 つで同じです。

```js
// Counter.wf をコンパイルした結果（抜粋）
const $t0 = $.template("<button><!>: <!></button>…");
export default function Counter($$props) {
  let count = $.state(0);
  let double = $.derived(() => $.get(count) * 2);
  return $b0();
  function $b0() {
    const $f = $t0(), $n = $.nodes($f);
    const $e0 = $.at($n, [0]);
    $.event_doc($e0, "click", () => (() => $.update(count, 1)));
    $.text($.at($n, [0, 2]), () => $.get(count));
    …
  }
}
```

- 読み書きの書き換え：`count` → `$.get(count)`、`count = v` → `$.set(…)`、`count++` → `$.update(…)`、`list.push(x)` → `$.mutate(list, …)`
- 静的な HTML は `<template>` から一括複製。変化する箇所だけに effect を張る（仮想 DOM なし）
- 要素の `{...obj}` は属性になり、`on…` という名前の関数はハンドラになる（オブジェクトが変わればハンドラも変わる）。要素の後ろに書いたものが優先（`<button {...props} onclick={…}>`）
- バブルするよく使うイベント（`click`・`input`・`keydown`・`pointerdown` など）は、種類ごとに document へ1つだけ登録（委譲）する。それ以外（`focus`・`load`・`close`・`scroll`・独自イベントなど）は要素に直接登録する。どちらも `event.currentTarget` はハンドラを書いた要素で、変更はハンドラの直後に同期で反映する
    - 直接登録したハンドラは、委譲したハンドラより先に動くことがある（内側の要素に書いたものより先のこともある）。委譲したハンドラは、イベントが document に届いたときに動くため
    - サーバーで描画した画像の `load`・`error` は、ハイドレーションの前に起きていると届かない。`bind:this` で受けた要素の `img.complete` を `$effect` で確かめる
    - 画面の更新そのものが起こしたイベント（フォーカス中の入力欄を動かしたときの Chrome の `blur` など）は、更新の直後に処理する。更新で要素が消えたときは、ハンドラを呼ばない
- `{#each}` はキーで行を再利用し、位置がずれた行だけを移動
- `<style>` はセレクタを書き換えてコンポーネント内に限定（`:global()` で除外）

## 今の制限

- あとから表示するコンポーネントは、`$state` ではなくふつうのオブジェクトに入れる：`lazy.Card = (await import("./Card.wf")).default; ready = true` として、`{#if ready}<lazy.Card />{/if}`
- `.wf.ts` の `$state` を `.ts` から再エクスポートすると、そこから import したコンポーネントでは状態として扱われない。再エクスポートも `.wf.ts` で行う
- 動的 JS は依存関係を実行時に追跡する。IR にある静的な依存関係は、静的 JS と WASM 出力が使う
- `.wf.ts` から import した名前は、シグナルか普通の関数かをファイル単位では区別できないため、実行時に判定している
- 一覧の書き換えは形で見分ける：`todos[i].done = …`・`todos[i] = x`（`i` は数値か変数）はその行だけ、`todos.splice(…)`・`push`・`sort` などは並びだけを `{#each}` に伝え、中身が変わった行だけを描き直す。それ以外の形のその場の書き換えは、一覧の全部の行を描き直す
- 行のテキストと属性は個別の effect を持たず、行が変わったときに一覧がまとめて書き込む。行の外の値（ほかの `$state`、関数の中で読む状態）が変わったときは全部の行を書き込み直す。行の値との比較（`selected === row.id`）は、関係する 2 行だけを更新する
- 要素を指す名前を通した書き換えも一覧の変更として扱う：`todos.forEach(t => { t.done = true })`（`map`・`filter`・`find`・`some`・`every`・`reduce` などのコールバックも）、`for (const t of todos) t.done = true`、`const t = todos.find(…); t.done = true`（`todos[i]`・`filter`・`slice` などで取った名前も）。どの行かはわからないので、一覧の全部の行を描き直す
- 要素を関数に渡してその中で書き換える形（`toggle(t)` の中の `t.done = …`）は検出できない。その関数の中で `todos[i]…` の形で書くか、新しい配列を代入する
- `{#snippet}` はファイルの最上位にだけ書ける。`bind:` は変数名だけ指定できる
- `$derived.heavy` は、条件を満たす式を Web Worker で計算する。満たさない式はメインスレッドで計算して次のタスクで反映する（[Web Worker](/docs/workers)）
