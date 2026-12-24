---
description: ブラウザで動くシングルページアプリ用のルーター。コードで書くルート、パラメーター、入れ子のレイアウト、データの読み込み、遅延読み込み、履歴に対応し、wingfold build のコンポーネントで使える。
---

Wingfold には、ページを移動する方法が 2 つある：

| | SPA ルーター（`@wingfold/runtime/spa`） | Kit のルーター |
|---|---|---|
| ルート | コードで書く | `app/routes/` のファイル |
| ページを作る場所 | ブラウザ | まずサーバー（HTML）、そのあとブラウザが引き継ぐ |
| データ | `load` はブラウザで動く | `load` はサーバーで動く |
| サーバー | `index.html` を返せれば何でもよい（静的ホスティングで足りる） | Kit のサーバー（Bun・Node.js・Deno・Workers） |
| ビルド | `wingfold build` と手持ちのバンドラー | `wingfold kit build` |

このページは SPA ルーターの説明。Kit のルーターは[レイアウトと画面遷移](/docs/routing)を参照。

## ルート

```js
// src/main.js
import { createRouter, lazy } from "@wingfold/runtime/spa";
import Layout from "../dist-wf/Layout.js";
import Home from "../dist-wf/Home.js";
import NotFound from "../dist-wf/NotFound.js";

createRouter({
  layout: Layout,
  title: "My app",
  routes: [
    { path: "/", component: Home, title: "Home" },
    {
      path: "/users/:id",
      component: lazy(() => import("../dist-wf/User.js")),
      load: ({ params, signal }) => fetch(`/api/users/${params.id}`, { signal }).then((r) => r.json()),
      title: ({ data }) => data.name,
    },
    { path: "/old-home", redirect: "/" },
  ],
  notFound: NotFound,
}).mount(document.getElementById("app"));
```

| パス | 一致する例 | `params` |
|---|---|---|
| `/users` | `/users` | `{}` |
| `/users/:id` | `/users/42` | `{ id: "42" }` |
| `/posts/:year/:slug?` | `/posts/2026` と `/posts/2026/hello` | `{ year, slug }`（ないときは `slug` がない） |
| `/files/*rest` | `/files/a/b.txt` | `{ rest: "a/b.txt" }` |

- 複数のルートに一致するときは、より具体的なものが勝つ。固定の部分 → `:param` → `:optional?` → `*rest` の順。書く順番は関係ない
- `component` にはコンポーネントか `lazy(() => import(…))` を渡す。遅延読み込みのページは最初に表示するときに読み込まれる（Vite などのバンドラーでは別ファイルになる）
- `load(ctx)` がページのデータ（またはその Promise）を返し、prop の `data` として届く。`ctx` には `params`・`query`・`url`・`signal`（終わる前に別のページへ移ると中断される）がある
- `title` は文字列か、`{ params, query, data }` を受け取る関数。いちばん内側の指定が使われ、なければルーターの `title`
- `redirect` は別のパスへ送る。転送元のパスは表示されない

## レイアウトと入れ子のルート

ルーターの `layout` がすべてのページを囲む。`children` を持つルートも、同じように子を囲む：

```js
{
  path: "/settings",
  component: SettingsLayout,          // {@render children()} を描く
  load: () => fetchAccount(),
  children: [
    { path: "", component: Profile },          // /settings
    { path: "billing", component: Billing },   // /settings/billing
  ],
}
```

```wf
<!-- src/SettingsLayout.wf -->
<script lang="ts">
  let { children, data }: { children: Snippet; data: { name: string } } = $props()
</script>

<h1>Settings for {data.name}</h1>
<nav><a href="/settings">Profile</a> <a href="/settings/billing">Billing</a></nav>
{@render children()}
```

- **両方のページに共通する階層はそのまま残る。** `/settings` から `/settings/billing` へ移ると、アプリのレイアウトと `SettingsLayout` は DOM も `$state` も保ち、内側だけが変わる。同じコンポーネントのページどうし（`/users/1` → `/users/2`）なら、ページも残って `params` と `data` だけが変わる
- `component` のないルートは、子をパスの下にまとめるだけ
- すべての階層の `load` は並行して動く

## 各階層が受け取るもの

| prop | |
|---|---|
| `params` | パスのパラメーター |
| `query` | クエリ文字列をオブジェクトにしたもの（`?tab=posts` → `{ tab: "posts" }`） |
| `data` | その階層の `load` が返したもの |
| `children` | レイアウト：次の階層。`{@render children()}` で描く |
| `path` | `notFound` のコンポーネント：一致しなかったパス |
| `error` | `error` のコンポーネント：`load` が投げたもの |

## リンクと移動

- アプリの中を指す普通の `<a href="/users/1">` は、ページを読み込み直さずに移動する。ほかのサイトへのリンク、`target="_blank"`・`download`・`rel="external"`・`data-wf-reload` の付いたもの、Ctrl・⌘・Shift を押したままのクリックは、普通に読み込む
- 戻る・進むが使え、スクロール位置も戻る。新しいページは先頭から（`#fragment` があればそこから）
- コードからは `navigate("/users/2")`。履歴を増やさないなら `navigate("/login", { replace: true })`

```wf
<script lang="ts">
  import { isActive, navigate, route } from "@wingfold/runtime/spa"
</script>

<a href="/" class:active={isActive("/", true)}>Home</a>
<a href="/users" class:active={isActive("/users")}>Users</a>
<p>You are at {route().path}</p>
<button onclick={() => navigate("/")}>Home</button>
```

- `route()` は `{ path, params, query, hash, pattern }` を返し、移動のたびに変わる（コンポーネントや `$derived` の中で読めば追従する）
- `isActive(href)` はそのパスとその下（`/users` なら `/users/1` も）で true。`isActive(href, true)` はそのパスだけ

## オプション

| オプション | |
|---|---|
| `routes` | ルート |
| `layout` | すべてのページを囲む |
| `notFound` | どれにも一致しないとき、レイアウトの中に出す |
| `error` | `load` が例外を投げたとき、ページの代わりに出す（なければコンソールにエラーを出し、ページは変わらない） |
| `base` | アプリがあるパス（`"/app"`）。その外へのリンクは普通に読み込む |
| `mode` | `"history"`（既定。普通のパス）か `"hash"`（`/#/users/1`。リンクは `href="#/users/1"` と書く） |
| `title` | 指定のないルートの `document.title` |

`createRouter(…)` は `{ mount(target), navigate(href, opts), ready, destroy() }` を返す。`ready` は最初のページを表示したら解決する。

## サーバー側

`mode: "history"` では、アプリのどのパスにも同じ `index.html` を返す必要がある（ページを読み込み直すと、ブラウザがサーバーに `/users/1` を求めるため）：

- Vite の開発サーバーと `vite preview` は最初からそうなっている
- 静的ホスティング：すべてのパスを `/index.html` に書き換える（Netlify の `_redirects` に `/* /index.html 200`、Vercel の `rewrites`、Cloudflare Pages は SPA なら自動）
- 自分のサーバー：ファイルではないパスに `index.html` を返す

`mode: "hash"` ならサーバー側の準備は要らない。

## デバッグパネルで見る

`wingfold build --dev` でビルドすると、[デバッグパネルと DevTools 拡張](/docs/setup)に「ページ」のタブが出る。一致したルート、その `params`・`query`・`data`・タイトルと、表示したページの記録（最初の読み込み、移動、戻る・進む）と、それぞれにかかった時間が見られる。

## ルーターなしで表示する（テスト用）

`route()` や `isActive()` を使うコンポーネントを単体で表示するときは、`@wingfold/runtime/spa/testing` で表示中のルートを決める。

```js
import { setRoute, peekRoute } from "@wingfold/runtime/spa/testing";

setRoute({ path: "/users/7", params: { id: "7" }, pattern: "/users/:id" });
mount(NavLink, target, { href: "/users/7", label: "User 7" });
```

- 省いた項目は空になる。ルーターがマウントされているときに `setRoute` を呼ぶとエラー
- `peekRoute()` は、追跡せずに今のルートを読む

## Kit のルーターを選ぶとき

Kit のルーターは各ページをまずサーバーで描き（最初の表示が速く、検索エンジンにも内容が届く）、`load` をサーバーで動かし（データベースに近く、秘密の値もサーバーに留まる）、フォーム送信・ストリーミング・事前レンダリング・ページのキャッシュを足す。コンポーネントは同じなので、書き直さずにどちらへも移れる。
