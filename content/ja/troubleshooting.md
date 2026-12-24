---
description: よくあるつまずきと、その原因・直し方です。コマンド、ハイドレーション、WASM、デバッグパネル、SPA、デプロイの順に並べています。
---

エラーにコードが付いているときは、まず[エラーリファレンス](/docs/errors)でそのコードを探してください。

## `wingfold` が見つからない

`command not found: wingfold` や `Executable not found in $PATH: "wingfold"` と出る。

- プロジェクトに `@wingfold/cli` を入れる（`npm install -D @wingfold/cli`）。npm のスクリプトや `npx wingfold` なら、`node_modules/.bin` のものが使われる
- その環境用のバイナリ（`@wingfold/cli-<OS>-<CPU>`）は `optionalDependencies` で入る。`--no-optional` などで外していないか確かめる
- 自分でビルドしたものを使うなら、環境変数 `WF_BINARY` にそのパスを入れる

## 「the server's HTML does not match」と出る

サーバーで描いた HTML と、ブラウザのコンポーネントが描くはずのものが違うので、描き直した、という警告です。ページは正しく出ますが、引き継ぎ（ハイドレーション）の速さが失われます。

- **props が違う**：サーバーとブラウザで同じ props を渡しているか確かめる（[サーバーレンダリング](/docs/server-rendering)）
- **目印がない**：自分のサーバーで描くときは、HTML を `<!--[-->` と `<!--]-->` で囲む
- **描くたびに変わる値**：`Date.now()`・`Math.random()`・`window` の大きさなどを描画に使うと、サーバーとブラウザで違う値になる。ブラウザでだけ決める値は `$effect` の中で入れる
- **ブラウザでだけ描きたいコンポーネント**：Kit なら `<script lang="ts" ssr="client">`

## `.wasm` が読み込めない

- **素のサーバー**：`.wasm` を `application/wasm` で返しているか確かめる。`.js` の隣に `.wasm` があるか（コピーし忘れ）も見る
- **バンドラー**：`new URL("./X.wasm", import.meta.url)` を扱えないバンドラーなら、`--wasm-load embed`（JS に埋め込む）でビルドする
- **Cloudflare Workers**：`wingfold build --wasm` の出力を Worker の中で動かすときは、実行時にバイト列から WASM をコンパイルできないので `--wasm-load import` を使う。Kit のアプリを Workers に置く場合は関係ない（ブラウザが `.wasm` を取りに行く方式のまま動き、サーバーレンダリングは JS で行う）
- 迷ったら `--static-js` でビルドすれば WASM を使わない（[バンドラーと素のページ](/docs/bundlers)）

## デバッグパネルが出ない

- 本番用のビルドには入らない。`wingfold kit dev`、または `wingfold build --dev` でビルドしたときだけ出る
- 右下のロゴのボタン、または Alt+Shift+D（Mac は Option+Shift+D）で開閉する
- ブラウザの拡張機能に「このページには Wingfold のデバッグ情報がない」と出るときも同じ（`--dev` を付け忘れていないか）

## 外から変えた値が画面に出ない

- `mount(Comp, el, { title })` に渡したただのオブジェクトは、あとで書き換えても追従しない。変える props は `mount_props` とシグナルで渡す（[JavaScript から使う](/docs/using-from-js)）
- Vanilla JS から `.wf.ts` の状態を読むときは `get(counter)`、書き換えはモジュールがエクスポートする関数を通す
- 更新はマイクロタスクでまとめて反映される。テストなどで直後に DOM を確かめるなら `flush()` を呼ぶ

## SPA で再読み込みすると 404 になる

`mode: "history"`（既定）では、ページを読み込み直すとブラウザがサーバーに `/users/1` などを求めます。サーバーがどのパスにも `index.html` を返すよう設定するか、`mode: "hash"` にします（[SPA ルーター](/docs/spa-router)）。

## スタイルが効かない・ほかに効いてしまう

- `<style>` は既定でそのコンポーネントの中だけに効く。子のコンポーネントやページ全体に効かせる部分は `:global()` で囲む
- 実行時に組み立てたクラス名（`` `bg-${color}-500` `` など）は、使われていないものとして削られることがある。Kit では `wf.json` の `css.safelist` に入れる（[ファイル・CSS・画像](/docs/assets)）

## `wingfold check --types` で型のエラーが出ない

プロジェクトに TypeScript が入っているか確かめてください（`npm install -D typescript`）。`--tsc` で使う `tsc` を指定することもできます（[型チェック](/docs/type-checking)）。

## ビルドし直したのに古いままに見える

- `npm start`（本番のサーバー）は、起動したときのファイルを返し続けることがある。ビルドし直したらサーバーも起動し直す
- ブラウザのキャッシュが残っているときは、強制的に読み込み直す

## Cloudflare にログインできない

`wrangler login` で `request_forbidden` や `No CSRF value available in the session cookie` と出るときは、`npx wrangler@4 login --device` でデバイスコードを使ってログインするか、API トークン（`CLOUDFLARE_API_TOKEN`）を使います（[デプロイ先](/docs/deploying)）。
