---
description: ルーン・ランタイム・SPA ルーター・Kit の関数と、ルートのファイルがエクスポートするものの早見表です。詳しくは各ページへ。
---

## `.wf` の書き方

| 書き方 | 働き | 詳しく |
|---|---|---|
| `$state(v)`・`$state<i32>(0)` | リアクティブな値。型の注釈で数値の種類（既定は `f64`） | [ルーン](/docs/runes#state) |
| `$derived(式)` | ほかの値から計算する値 | [ルーン](/docs/runes#derived) |
| `$derived.heavy(式)` | 計算を Web Worker で行う派生値（最初の結果まで `undefined`） | [ルーン](/docs/runes#derivedheavy) |
| `$effect(() => { …; return 後片付け })` | 読んだ値が変わるたびに動く処理 | [ルーン](/docs/runes#effect) |
| `let { a, b = 1 }: {…} = $props()` | props | [ルーン](/docs/runes#props) |
| `$context.set(key, v)`・`$context.get<T>(key)` | 子孫へ値を渡す | [ルーン](/docs/runes#context) |
| `{#if}`・`{:else if}`・`{:else}` | 条件 | [ブロック](/docs/blocks#if) |
| `{#each list as item, i (key)}`・`{:else}` | 繰り返し | [ブロック](/docs/blocks#each) |
| `{#await p}`・`{:then v}`・`{:catch e}` | Promise | [ブロック](/docs/blocks#await) |
| `{#snippet name(args)}`・`{@render name(args)}` | マークアップのコンポーネント化、`children` | [ブロック](/docs/blocks#snippet-と-render) |
| `bind:value`・`bind:checked`・`bind:this` | 要素との双方向の結び付け | [テンプレートの書き方](/docs/template-syntax#bind) |
| `class:name={cond}`・`onclick={f}` | クラスの切り替え、イベント | [テンプレートの書き方](/docs/template-syntax#クラスの切り替え) |
| `<script host>` | 常に JS で動くコード | [コンポーネント](/docs/components) |
| `<script lang="ts" ssr="client">` | サーバーでは描かないコンポーネント（Kit） | [レンダリングとハイドレーション](/docs/rendering) |
| `<style>`・`:global()` | スコープ付きの CSS | [コンポーネント](/docs/components) |

## `@wingfold/runtime`

1 つずつの引数・戻り値・例は [ランタイムの関数](/docs/runtime)。

| 関数 | 働き |
|---|---|
| `mount(Comp, target, props?)` | `target` の末尾にコンポーネントを足す。`{ destroy() }` を返す |
| `mount_props(Comp, target, getters)` | 各 prop を関数で渡す（シグナルを読めば追従する） |
| `hydrate(Comp, target, props?)`・`hydrate_props(…)` | サーバーの HTML（`<!--[-->…<!--]-->`）を引き継ぐ |
| `state(v)`・`get(s)`・`set(s, v)` | シグナルを作る・読む・書く |
| `effect(fn)` | 読んだシグナルが変わるたびに動く。コンポーネントの外でも使える |
| `untrack(fn)` | 依存にせずに読む |
| `flush()` | 保留中の更新をすぐ反映する |

詳しくは [JavaScript から使う](/docs/using-from-js)。

| モジュール | 中身 | 詳しく |
|---|---|---|
| `@wingfold/runtime/server` | `context()`（`r.styles()` で CSS を集める）。`--ssr` の出力が使う | [サーバーレンダリング](/docs/server-rendering) |
| `@wingfold/runtime/spa` | `createRouter`・`lazy`・`route()`・`isActive()`・`navigate()` | [SPA ルーター](/docs/spa-router) |
| `@wingfold/runtime/router` | Kit のルーター：`navigate(href)`・`refresh()` | [レイアウトと画面遷移](/docs/routing) |
| `@wingfold/runtime/react`・`/vue` | `react(el, Comp, props)`・`vue(el, Comp, props)`：コンポーネントの中に React・Vue のコンポーネントを置く | [npm ライブラリの利用](/docs/npm-libraries) |
| `@wingfold/runtime/table` | TanStack Table（ヘッドレス） | [npm ライブラリの利用](/docs/npm-libraries) |
| `@wingfold/runtime/dev` | `wingfold build --dev` の出力が使う（デバッグパネル） | [導入](/docs/setup) |

## SPA ルーター

```ts
createRouter({ routes, layout?, notFound?, error?, base?, mode?: "history" | "hash", title? })
  → { mount(target), navigate(href, { replace? }), ready, destroy() }
```

| ルートの項目 | 働き |
|---|---|
| `path` | `/users/:id`・`:slug?`・`*rest`・`""` |
| `component` | コンポーネントか `lazy(() => import(…))` |
| `children` | 入れ子のルート（`component` はレイアウトになる） |
| `load(ctx)` | データ。`ctx` は `{ params, query, url, signal }` |
| `redirect` | 文字列か `(ctx) => string` |
| `title` | 文字列か `({ params, query, data }) => string` |

各階層の props：`params`・`query`・`data`・`children`（レイアウト）・`path`（`notFound`）・`error`（`error`）。

## Kit：ルートのファイル

| ファイル | エクスポート |
|---|---|
| `+page.ts` | `load(ctx)`・`actions`・`title()`・`meta()`・`links()`・`scripts()`・`jsonld()`・`prerender`・`entries()`・`cache` |
| `+layout.ts` | `load(ctx)`・`title()`・`meta()`・`links()`・`scripts()`・`jsonld()`・`cache` |
| `+page.wf`・`+layout.wf` | props：`data`・`params`・`form`・`error`（ページ）、`children`（レイアウト） |
| `+server.ts` | `GET`・`POST`・`PUT`・`PATCH`・`DELETE` など（`(ctx) => 値`）、または `endpoint()` |
| `+middleware.ts`・`app/hooks.ts` | `handle(ctx, next)` |
| `+socket.ts` | `socket({…}, handlers)` |
| `+error.wf` | props：`error`（`{ status, message }`） |

詳しくは [Kit の概要](/docs/kit)・[プロジェクトの構成](/docs/project-structure)。

## Kit：`ctx`

| 項目 | 中身 |
|---|---|
| `method`・`path`・`params`・`query` | リクエストの基本（`query` は `URLSearchParams`） |
| `locale` | 多言語のときの言語 |
| `header(name)`・`text()`・`json()`・`form()` | ヘッダーと本文 |
| `request` | プラットフォームの `Request` |
| `cookies` | `get`・`getAll`・`set(name, value, opts)`・`delete` |
| `setHeaders({…})` | レスポンスのヘッダー |
| `locals` | フックが入れる値（`ctx.locals.user` など） |
| `ip` | クライアントのアドレス |

## Kit：`@wingfold/kit`

| 関数 | 働き | 詳しく |
|---|---|---|
| `error(status, message?)` | エラーにする（`+error.wf` が出る） | [エラーとリダイレクト](/docs/errors-redirects) |
| `redirect(status, location)` | 転送する | [エラーとリダイレクト](/docs/errors-redirects) |
| `fail(status, data)` | フォーム送信の失敗を返す（ページは `form` で受け取る） | [フォーム送信](/docs/form-actions) |
| `v.string()`・`v.number()`・`v.int()`・`v.boolean()`・`v.enum()`・`v.literal()`・`v.array()`・`v.object()`・`v.file()`・`v.custom()` | 入力の形 | [入力の検証](/docs/validation) |
| `validate(schema, value)` | Standard Schema で検証する | [入力の検証](/docs/validation) |
| `endpoint(spec, fn)`・`action(spec, fn)`・`derive(fn)` | 検証とミドルウェア付きの API・アクション | [入力の検証](/docs/validation) |
| `sequence(...handles)` | フックを順につなぐ | [フックとミドルウェア](/docs/middleware) |
| `cors()`・`rateLimit()`・`csrf()`・`securityHeaders()`・`logger()`・`bodyLimit()` | 組み込みのミドルウェア | [セキュリティ](/docs/security) |
| `session({ secret, … })` | セッション（`.required()`・`.read(ctx)`） | [セッションと認証](/docs/sessions) |
| `hashPassword()`・`verifyPassword()` | パスワードのハッシュ | [セッションと認証](/docs/sessions) |
| `socket()`・`publish(topic, value)`・`subscribers(topic)` | WebSocket | [WebSocket](/docs/websocket) |
| `command(shape, fn)` | 引数を確かめるコマンド | [コマンドと定期実行](/docs/commands) |
| `invalidate(path?)` | ページのキャッシュを消す | [ページのキャッシュ](/docs/page-caching) |

## Kit：自動で作られるファイル

| ファイル | 中身 | 詳しく |
|---|---|---|
| `app/$env.ts`・`app/$env.server.ts` | 型付きの環境変数 `env` | [環境変数](/docs/env) |
| `app/$i18n.ts` | `t()`・`href()`・`n()`・`d()` | [多言語対応](/docs/i18n) |
| `app/$api.ts` | 型付きの API クライアント | [型付きクライアント](/docs/typed-client) |

## Kit：`@wingfold/kit/test`

`testApp()` が返すもの：`get`・`post`・`put`・`patch`・`delete`・`fetch`・`page(path)`・`form(path, fields)`・`run(name, args)`・`ctx()`・`render(src, props)`（コンポーネントを描いて `click`・`type`・`fire`・`tick`）。詳しくは[テスト](/docs/testing)。

## コマンド

`wingfold build`・`check`・`fmt`・`convert`・`kit dev`・`kit build`・`kit run`・`create` は [CLI](/docs/cli) を参照。
