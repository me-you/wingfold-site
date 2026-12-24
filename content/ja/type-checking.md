---
description: wingfold check --types は、プロジェクトの TypeScript で .wf ファイルを型チェックし、エラーを .wf ファイル上の位置で知らせます。
---

`.wf` を型チェック用の TypeScript（影のファイル）に変換し、**プロジェクトにある tsc** で検査して、エラーを `.wf` の行・列に戻して表示する。TypeScript 7（ネイティブ版）と 5.9 の両方で、同じ誤りが同じ位置に出ることをテストしている（エラーのコードは違うことがある）。

Kit のアプリでは、先に生成ファイル（`app/$api.ts`・`$env.ts`・`$env.server.ts`・`$i18n.ts`）を書くので、作成直後や clone 直後でもビルドせずに検査できる。環境変数の値は要らない。`app/wf.json` の誤りはエラー（[KIT](/docs/errors#kit)）として表示する。Rust のサーバーでは、`$api.ts` と `$types.ts` は `cargo build` が書く。

```text
types-fixtures/Bad.wf:11:7: error[TS2322]: Type 'number' is not assignable to type 'string'.
    11 | <Card title={count} />
       |       ^
```

- 影のファイルの中身：`<script host>` と `<script>` をそのまま並べ、その後にテンプレートを 1 つの関数として書く。テンプレートの式は、テンプレートでのスコープのまま TS の文になる（`{#each}` の要素は `for…of` の変数、スニペットの引数は関数の引数）
- 型が付くもの：
    - テンプレートの式すべて（存在しない名前、型の合わない呼び出し）
    - イベント：`onclick={(e) => …}` の `e` は `PointerEvent`、`onkeydown` なら `KeyboardEvent`（TypeScript 5.9 以降の DOM の型定義どおり）
    - コンポーネントの props：`<Card title={count} />` の型違い、必須の props の書き忘れ、存在しない props
    - `bind:value={x}`：代入できる値か（`const` や計算式は誤り）
    - `bind:this={el}`：その要素の型（`HTMLElementTagNameMap` から。SVG は `SVGElementTagNameMap`）が `el` に入るか
- 位置の対応：コピーした式は 1 文字単位で、まわりの補助コードはそれを書いた要素に対応させる。tsc の列は UTF-16 単位なので、日本語を含む行でも正しい位置になる
- tsc の場所：`--tsc` で指定するか、`node_modules/.bin/tsc` をルートから上にたどって探し、なければ PATH の `tsc`。TypeScript 7 は JS から呼ぶ API を持たないので、tsc をコマンドとして実行し、出力を読み取る方式にした
- 影のファイルは `<ルート>/.wf/types/` に、元と同じ相対パスで `X.wf.ts` として書く。`import X from "./X.wf"` は TypeScript の通常の探し方でこれを見つける。`rootDirs` で元のディレクトリと重ねるので、ほかの `.ts` や `.wf.ts` への相対 import は元のファイルを指す
- プロジェクトに `tsconfig.json` があれば、それを継承する（必要な設定だけ上書き）
- ルーンなどの型は `packages/runtime/src/wf-env.d.ts`（`$state`・`$derived`・`$props`・`i32`・`Snippet`・`Component`）。`wf` コマンドに組み込んであり、エディタ用には `@wingfold/runtime/env` として読み込める

**`.ts` から使うとき（`--emit-dts`）**：各コンポーネントの横に `<名前>.d.wf.ts`（props の型付きの既定エクスポート）を書く。TypeScript は `allowArbitraryExtensions` を有効にすると、`import Card from "./Card.wf"` の型をこのファイルから読むので、`.ts` からコンポーネントを使うときに props の補完と型チェックが効く。

```ts
// Card.d.wf.ts（生成）
/// <reference types="@wingfold/runtime/env" />
declare const _default: Component<{ title: string; size?: i32; }>;
export default _default;
```
