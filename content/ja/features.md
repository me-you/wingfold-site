---
description: Wingfold でできることの一覧です。使い方ごとに、どの機能が使えるか、どのページに詳しい説明があるかをまとめています。
---

## 4 つの使い方

| 使い方 | 使うもの | 向いているもの |
|---|---|---|
| UI フレームワーク | `wingfold build` ＋ `@wingfold/runtime` | 既存のページやアプリ（React・Vue・サーバーのテンプレート）の一部にコンポーネントを置く |
| SPA | 上 ＋ `@wingfold/runtime/spa` | ブラウザだけで画面遷移するアプリ。静的ホスティングに置ける |
| 自分のサーバーで SSR | 上 ＋ `wingfold build --ssr` ＋ `hydrate` | Express・Hono などのサーバーで HTML を描き、ブラウザで引き継ぐ |
| Kit | `wingfold kit` | ファイルでルートを決め、サーバーで描くフルスタックのアプリ |

下の表の「使える場面」は、**共通**（4 つすべて）、**SPA**、**SSR**（自分のサーバーと Kit）、**Kit**（Kit だけ）のどれかです。

## コンポーネント

| 機能 | 内容 | 使える場面 | 詳しく |
|---|---|---|---|
| `.wf` コンポーネント | `<script>`・マークアップ・`<style>` を 1 つのファイルに書く | 共通 | [コンポーネント](/docs/components) |
| リアクティブな値 | `$state`・`$derived`・`$effect`・`$props`、計算を Web Worker で行う `$derived.heavy` | 共通 | [コンポーネント](/docs/components) |
| ブロック | `{#if}`・`{#each … (key)}`・`{#await}`・`{#snippet}`／`{@render}` | 共通 | [コンポーネント](/docs/components) |
| 要素とのつなぎ | `bind:value`・`bind:checked`・`bind:this`、`class:名前`、`onclick` などのイベント | 共通 | [コンポーネント](/docs/components) |
| スコープ付きの CSS | `<style>` は既定でそのコンポーネントの中だけに効く。全体には `:global()` | 共通 | [コンポーネント](/docs/components) |
| コンテキスト | `$context` で親から子孫へ値を渡す | 共通 | [コンポーネント](/docs/components) |
| 共有の状態 | `.wf.ts` のトップレベルにルーンを書き、複数のコンポーネントとVanilla JS から使う | 共通 | [JavaScript から使う](/docs/using-from-js) |
| 常に JS で動くコード | `<script host>`（fetch・DOM の読み取り・外部ライブラリ） | 共通 | [コンポーネント](/docs/components) |
| ほかのフレームワークのコンポーネント | React・Vue のコンポーネントをアイランドとして中に置く、TanStack Table などのヘッドレスなライブラリ | 共通 | [npm ライブラリの利用](/docs/npm-libraries) |

## コンパイラと出力

| 機能 | 内容 | 使える場面 | 詳しく |
|---|---|---|---|
| 仮想 DOM なし | 変わった値に関わる DOM だけを直接書き換えるコードを出す | 共通 | [コンパイラの仕組み](/docs/compiler) |
| コンポーネントごとに実行方式を選ぶ | 値がいくつかのコンポーネントは、実行時に依存を追跡する動的 JS（出力が最小）。レコードの一覧を持つコンポーネントは、更新の順番をコンパイル時に決めた静的 JS。配列の並べ替え・毎回配列を調べる派生値・長い派生値の連鎖は WebAssembly。選んだ方式と理由は `wingfold build` が表示する | 共通 | [出力の選び方](/docs/choosing-output) |
| WASM 出力 | 数値・文字列・配列・構造体を WASM 側で持ち、JS と 1 つの依存グラフで動く | 共通 | [WASM 出力](/docs/wasm-output) |
| WASM の読み込み方 | `fetch`（既定）・`import`（Workers・バンドラー）・`embed`（1 ファイル） | 共通 | [バンドラーと素のページ](/docs/bundlers) |
| Web Worker | `$derived.heavy` は派生値を、`<script worker>` はコンポーネントの WASM の部分を Worker で計算する。Worker が使えなければメインスレッドで同じ結果 | 共通 | [Web Worker](/docs/workers) |
| フォルダごとのビルド | `wingfold build src` でサブフォルダの構成のまま出力。import も書き換える | 共通 | [導入](/docs/setup) |
| バンドラーなしでも動く | 出力は普通の ES モジュール。import map だけで読み込める | 共通 | [バンドラーと素のページ](/docs/bundlers) |

## ルーティング

| 機能 | 内容 | 使える場面 | 詳しく |
|---|---|---|---|
| SPA ルーター | ルートをコードで書く。`:id`・`:slug?`・`*rest`、入れ子の `children`、ブラウザで動く `load`、遅延読み込み、`redirect`・`title`、history と hash の 2 つのモード | SPA | [SPA ルーター](/docs/spa-router) |
| ファイルでルート | `app/routes/` の `+page.wf`・`+layout.wf`・`[id]` フォルダ・`(group)` フォルダ | Kit | [プロジェクトの構成](/docs/project-structure) |
| レイアウトが残る | 両方のページに共通する階層は、移動しても DOM と `$state` を保つ | SPA・Kit | [レイアウトと画面遷移](/docs/routing) |
| リンクのクリックの処理 | 普通の `<a href>` で、ページを読み込み直さずに移動する | SPA・Kit | [レイアウトと画面遷移](/docs/routing) |
| エラーとリダイレクト | `error()`・`redirect()` と `+error.wf` | Kit | [エラーとリダイレクト](/docs/errors-redirects) |

## サーバーレンダリング

| 機能 | 内容 | 使える場面 | 詳しく |
|---|---|---|---|
| SSR 用のビルド | `wingfold build --ssr` で HTML を返す関数を作る。CSS は `context()` が集める | SSR | [サーバーレンダリング](/docs/server-rendering) |
| ハイドレーション | サーバーの HTML を作り直さずに引き継ぐ。食い違えば警告を出して描き直す | SSR | [レンダリングとハイドレーション](/docs/rendering) |
| 自動のサーバーレンダリング | ページとレイアウトの `load` をサーバーで動かし、HTML とデータをまとめて返す | Kit | [レンダリングとハイドレーション](/docs/rendering) |
| ストリーミング | `load` が返す Promise は、解決したものから後で送る | Kit | [ストリーミング](/docs/streaming) |
| ブラウザだけで描くコンポーネント | `<script ssr="client">` のコンポーネントは、サーバーでは空けておき、ブラウザが描く（`wingfold build --ssr`・Kit・Rust のサーバーで同じ） | 共通 | [レンダリングとハイドレーション](/docs/rendering) |

## データ・API・フォーム（Kit）

| 機能 | 内容 | 詳しく |
|---|---|---|
| データの読み込み | `+page.ts`・`+layout.ts` の `load`。サーバーで動くので DB や秘密の値を直接使える | [Kit の概要](/docs/kit) |
| API | `+server.ts` に `GET`・`POST` などを書く | [Kit の概要](/docs/kit) |
| 型付きクライアント | API から `app/$api.ts` を作り、型付きの関数で呼べる | [型付きクライアント](/docs/typed-client) |
| フォーム送信 | `+page.ts` の `actions`。JS がなくても動く | [フォーム送信](/docs/form-actions) |
| 入力の検証 | `v` や Standard Schema のライブラリで入力の形を書く | [入力の検証](/docs/validation) |
| フックとミドルウェア | `app/hooks.ts` と、フォルダごとの `+middleware.ts` | [フックとミドルウェア](/docs/middleware) |
| Cookie とヘッダー | `load`・API・フォーム送信から読み書きする | [Cookie とヘッダー](/docs/cookies-headers) |
| セッションと認証 | `session()` がサインインしたユーザーのデータを Cookie に保存する | [セッションと認証](/docs/sessions) |
| 環境変数 | `wf.json` に並べると、サーバーとブラウザで型付きで使える | [環境変数](/docs/env) |
| コマンドと定期実行 | `app/commands` の処理を、手動でも決まった時刻でも動かす。引数は型付きで確かめる。自分のサーバーと Cloudflare Workers で動く（Vercel・Netlify は実験的） | [コマンドと定期実行](/docs/commands) |
| 多言語対応 | 言語ごとのメッセージと、型付きの `t()`・`href()`・`n()`・`d()` | [多言語対応](/docs/i18n) |
| WebSocket | `+socket.ts` を置くと、そのパスで受け付ける | [WebSocket](/docs/websocket) |
| OpenAPI | エンドポイントのスキーマから OpenAPI 3.1 と確認用ページを作る | [OpenAPI](/docs/openapi) |
| `<head>` の追加 | 外部スクリプトと JSON-LD をページごとに入れる | [script と JSON-LD](/docs/head) |
| データベース | 特定の DB に縛られない。SQLite・PostgreSQL・MySQL などを npm のドライバーで使う。雛形は SQLite・PostgreSQL・MySQL × Drizzle・Prisma（`wingfold create --db … --orm …`）。Rust は SQLx | [データベース](/docs/database) |
| テスト | `wingfold test` で、コンポーネント・ページ・API をまとめてテストする。Rust のサーバーでは `cargo test` も動かす | [テスト](/docs/testing) |

## パフォーマンス（Kit）

| 機能 | 内容 | 詳しく |
|---|---|---|
| 事前レンダリング | ビルド時にページをファイルにする。多言語のページも全言語分 | [事前レンダリング](/docs/prerendering) |
| ページのキャッシュ | 事前レンダリングできないページを、しばらくメモリから返す | [ページのキャッシュ](/docs/page-caching) |
| CSS の最適化 | 使われていないルールの削除、ページ別の分割、必要な分を `<head>` に埋め込む | [ファイル・CSS・画像](/docs/assets) |
| 画像の最適化 | WebP・AVIF と、幅ごとの画像を作る | [ファイル・CSS・画像](/docs/assets) |
| 圧縮と長期キャッシュ | minify・brotli・gzip、ハッシュ付きのファイル名 | [ファイル・CSS・画像](/docs/assets) |
| Early Hints | `load` の実行中に、JS と WASM のダウンロードを始めてもらう | [Early Hints](/docs/early-hints) |

## セキュリティ（Kit）

| 機能 | 内容 | 詳しく |
|---|---|---|
| CSRF 対策 | 最初から有効 | [セキュリティ](/docs/security) |
| 定番のミドルウェア | よく使う保護を組み込みで用意 | [セキュリティ](/docs/security) |
| サーバー専用のコード | `.server.ts` はブラウザ側から読み込めない（ビルドがエラーにする） | [プロジェクトの構成](/docs/project-structure) |

## ランタイムとデプロイ（Kit）

| 機能 | 内容 | 詳しく |
|---|---|---|
| 4 つのランタイム | Bun・Node.js・Deno・Cloudflare Workers に、それぞれ専用のアダプター | [ランタイム](/docs/runtimes) |
| デプロイ先 | Vercel・Netlify（`--adapter`）、Node のサーバーを動かすところ（Leapcell・Render など） | [デプロイ先](/docs/deploying) |
| Rust のサーバー | `load`・API・サーバーレンダリングを Rust で書く。ブラウザ側は同じ | [Rust サーバー](/docs/rust-server) |
| 画面は TypeScript、API は Rust | `app/wf.json` の `"proxy"` で API を Rust のサーバーに回し、`api_client` で型付きクライアントを共有する | [Rust サーバー](/docs/rust-server) |

## 開発の道具

| 機能 | 内容 | 使える場面 | 詳しく |
|---|---|---|---|
| デバッグパネル | ページ右下のロゴのボタン。コンポーネントツリー（要素・テキストも）、props・`$state`（書き換え可）・`$derived`、更新の記録、ページで選ぶ。静的 JS・WASM のコンポーネントの値も扱える | 共通（`--dev`）。SPA ルーターではページのタブ、Kit ではサーバーのデータとサーバーのタブも | [開発サーバーと DevTools](/docs/dev-server) |
| ブラウザの拡張機能 | 同じパネルを開発者ツールの中に出し、Elements パネルと連携する | 共通（`--dev`） | [開発サーバーと DevTools](/docs/dev-server) |
| 開発サーバー | 保存でビルドし直し、コンポーネントの状態を保ったまま差し替える（HMR）。サーバーのタイムライン | Kit | [開発サーバーと DevTools](/docs/dev-server) |
| 型チェック | `wingfold check --types` が、プロジェクトの TypeScript で `.wf` を調べ、エラーを `.wf` の位置で出す | 共通 | [型チェック](/docs/type-checking) |
| エディタ | 言語サーバーと VS Code 拡張（診断・補完・ホバー・定義へ移動・名前の変更・整形） | 共通 | [エディタの設定](/docs/editor-support) |
| 整形 | `wingfold fmt` でマークアップを整える | 共通 | [エディタの設定](/docs/editor-support) |
| 診断コード | エラーと警告にコードと直し方が付く。`--json` で機械向けにも | 共通 | [エラーリファレンス](/docs/errors) |

## 移行と AI

| 機能 | 内容 | 詳しく |
|---|---|---|
| Svelte からの移行 | 同じところ・違うところと、書き換え方の表 | [Svelte からの移行](/docs/from-svelte) |
| Vue・React からの変換 | `wingfold convert` が `.vue`・`.jsx`・`.tsx` を `.wf` に書き換える | [Vue・React からの移行](/docs/migration) |
| AI アシスタント向け | `llms.txt`・`llms-full.txt` と、エージェント用のスキル | [AI アシスタント](/docs/ai) |
| ほかとの比較 | 同じ仕様のアプリでの比較 | [ほかのフレームワークとの比較](/docs/comparison) |
