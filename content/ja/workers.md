---
description: 重い計算をメインスレッドから Web Worker に移す 2 つの方法（$derived.heavy と <script worker>）です。
---

重い計算をメインスレッドで行うと、その間は入力やアニメーションが止まります。Wingfold には、計算を Web Worker（別スレッド）に移す方法が 2 つあります。どちらも DOM の更新はメインスレッドのままで、Worker が使えないときはメインスレッドで同じ結果を出します。

実行方式（静的 JS・WebAssembly・動的 JS）の選択と、計算を行うスレッドの選択は、別の仕組みです（[出力の選び方](/docs/choosing-output)）。

## 2 つの方法

| | `$derived.heavy` | `<script lang="ts" worker>` |
|---|---|---|
| 対象 | 1 つの派生値 | コンポーネントの WASM の部分（状態・`$derived`・WASM になったハンドラー） |
| 書く場所 | 式ごと | コンポーネントごと |
| 実行方式 | 静的 JS・WebAssembly・動的 JS のどれでも使える | WASM にできる計算が要る（自動選択では WASM になる） |
| Worker の数 | コンポーネント（モジュール）ごとに 1 つ | ページに 1 つ（`worker` のコンポーネントすべてで共有） |
| 値が届くまで | 最初の結果が届くまで `undefined` | 最初の表示はメインスレッドで計算するので、待たない |
| Worker が使えないとき | メインスレッドで計算する | `worker` を書かなかったときと同じく、メインスレッドで動く |

1 つの重い集計だけを外に出したいなら `$derived.heavy`、並べ替えなど 1 回の更新そのものが重いコンポーネントなら `<script worker>` が向いています。

## `$derived.heavy`

```ts
let stats = $derived.heavy(summarize(todos))   // 最初の結果が届くまでは undefined

function summarize(list: Todo[]) {   // 同じファイルの関数はワーカーへ一緒に送られる
  return …
}
```

- 書き方は `$derived` と同じです。式が読む値（`todos`）はメインスレッドで読み、コピーしてワーカーへ送ります。依存関係はこの読み取りで決まります
- 2 回目以降の計算中は、直前に届いた結果を持ったままです。計算中に入力が変わったときは、古い結果を反映せず、終わったあとに最新の値で 1 回だけ計算し直します（1 つの値につき、ワーカーで動く計算は同時に 1 つまで）
- ワーカーへ行けるのは、次のものだけを使う式です
  - 同じファイルの最上位の関数（`<script>` と `<script host>`。`.wf.ts` ではそのモジュール）と、その関数が使う関数
  - アプリの `.ts`・`.js` ファイルから import した関数（ワーカーがそのファイルを自分で読み込みます）
  - 組み込み（`Math`・`JSON`・`Array` など）
- import した関数は、引数だけで結果が決まるものにします。ワーカーはそのファイルを別に読み込むので、メインスレッドで書き換えたモジュールの変数は見えません。`.wf`・`.wf.ts`・npm のパッケージから import した関数はワーカーへ行きません
- それ以外（ほかの import、DOM、async、値を書き換える式）は、メインスレッドで計算して次のタスクで反映します。`wingfold build` が理由を表示します（例：`$derived.heavy on the main thread (stats: `load` is not a function declared in this file)`）
- WASM の配列（`$state<T[]>` が WASM にあるとき）は、数値の並びのままワーカーへ送り、ワーカーの中でオブジェクトにします
- サーバーレンダリングでは、普通の `$derived` と同じくその場の値が HTML に入ります
- 値のコピーにも時間がかかるので、入力が大きく計算が軽い式は `$derived` のほうが速くなります
- `$derived.heavy` を使わないアプリのランタイムの大きさは変わりません（使うと gzip で約 0.4 KB 増えます）

テンプレートでは、`undefined` のときの表示も書きます。

```wf
{stats?.count ?? "計算中…"}
```

## `<script lang="ts" worker>`

```html
<script lang="ts" worker>
  interface P { id: i32; score: f64 }
  let ps = $state<P[]>([])
  function flip() { ps.sort((a, b) => a.score - b.score) }
</script>
```

- `worker` と書く以外は、書き方は何も変わりません。コンポーネントの WASM の部分が Worker で動きます
- 最初の表示はメインスレッドで計算します（Worker を待ちません）。その後の最初の更新のときに、それまでの呼び出しを Worker で再現して Worker に移ります
- WASM のモジュールはメインスレッドで 1 回だけコンパイルして Worker に渡します。通信は postMessage で、COOP・COEP ヘッダーは要りません
- 配列は、変わった行だけを送ります（8 分の 1 を超える行が変わったときは全体を渡します）。JS 側で読まない配列は送りません
- 重い計算があるのに `worker` を付けていないコンポーネントには、`wingfold build` がヒントを出します
- テストでは `worker_settled()` で、Worker に送った変更がすべて反映されるまで待てます

1 回の操作でメインスレッドが使う時間（Chrome、20000 行。本体のガイドに載っている計測）：

| コンポーネント | `worker` なし | `worker` あり |
|---|---|---|
| Sort（並べ替え） | 0.85〜0.92 ms | 0.08〜0.14 ms |
| List（1 行の書き換え） | 0.23〜0.26 ms | 0.13〜0.14 ms |
| Cell（小さいコンポーネント） | 0.07〜0.09 ms | 0.03〜0.17 ms（差は測定の揺れの範囲） |

小さいコンポーネントでは得になりません（往復のぶん反映が遅れます）。1 回の更新に時間がかかるコンポーネントにだけ付けます。

## メインスレッドに残る処理

- テンプレート、`{#if}`・`{#each}`、DOM の更新
- JS の `$effect`、`<script host>`、JS のまま動く関数とハンドラー（`preventDefault` なども今までと同じく使えます）
- `<script worker>` では、メインスレッドが WASM の値の写しを持ち、JS からの読み取りは写しを返します。JS から書いた値はすぐに写しに入り、Worker で計算した値は答えが届いたとき（1 往復、数十マイクロ秒）に反映されます

## Worker が使えないとき

Worker のない環境、ワーカーを許さない Content-Security-Policy、コピーできない値、Worker の読み込みの失敗や中のエラーのときは、メインスレッドで計算します。結果は同じです。

## Content-Security-Policy と `--worker-files`

| | `$derived.heavy` | `<script worker>` |
|---|---|---|
| Kit | コンポーネントの隣に書き出した `<名前>.heavy.js` から作る | ランタイムの隣に書き出した `worker.js` から作る |
| `wingfold build` | Blob から作る（`worker-src blob:` が要る） | Blob から作る |
| `wingfold build --worker-files` | `<名前>.heavy.js` を書き出してそこから作る | `worker.js` を使う（ランタイムの隣に `worker.js` と `worker-main.js` を置く） |

Kit と `--worker-files` は、Content-Security-Policy が `worker-src 'self'` だけでも動きます。

## 制限と WF406

- `<script worker>` で、WASM にできるものがないコンポーネントはビルドエラー（[WF406](/docs/errors#wf406)）になります。要素の型を `interface` で宣言していない配列（`$state([5, 3, 9])` など）は WASM にならないので、並べ替えだけのコンポーネントでもこのエラーになります。`$state<Item[]>(...)` のように宣言します（[WASM 出力](/docs/wasm-output)）
- `<script worker>` で、JS のまま動く関数が WASM の値を書いてから WASM の `$derived` を読む形もビルドエラー（WF406）です。Worker の計算を待たずに古い値を読むことになるためです。その処理を `<script>` の WASM になる関数に移すか、`$effect` で読みます
- 開発ビルド（デバッグパネルあり）では、パネルに今の値を出すため、JS 側で読まない配列も送り返します
- Playground のプレビューでは、`$derived.heavy` も `<script worker>` も、ワーカーを Blob から作って動かします（`--worker-files` を付けない `wingfold build` と同じ）
