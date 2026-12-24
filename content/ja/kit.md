---
description: Kit は routes フォルダからサーバーとクライアントを作ります。サーバーレンダリング、クライアント側のルーター、API をまとめて扱います。
---

`wingfold kit build app --out dist` で、ルートのフォルダからサーバーとクライアントの両方を作る。SvelteKit と同じファイルの置き方：

```text
app/routes/+page.wf              → ページ /
app/routes/+page.ts              → そのページのデータ読み込み export function load(ctx)。ページは data として受け取る
app/routes/users/[id]/+page.wf   → /users/:id（ページは params を受け取る）
app/routes/api/hello/+server.ts  → API。export function GET / POST / … (ctx)
app/routes/+layout.wf            → その下のすべてのページを囲むレイアウト（{@render children()} の位置にページが入る）
app/routes/+layout.ts            → レイアウトのデータ読み込み export function load(ctx)。レイアウトは data として受け取る
app/routes/+error.wf             → エラーページ（[エラーとリダイレクト](/docs/errors-redirects)）。一番上のものは、どのルートにも合わない URL にも使う
app/routes/(group)/…             → ( ) のフォルダは URL に入らない
```

`+page.ts`・`+layout.ts` で `export function title({ data, params })` を書くと、ページの `<title>` になる（ページのものを優先し、なければ内側のレイアウトから順に、それもなければ `--title` の値）。

`export function links({ data, params })` で `<link>` も指定できる：`[{ rel: "canonical", href: "…" }, { rel: "icon", href: "/favicon.svg" }]` のように返す（属性はそのまま）。外側のレイアウトから順に並べ、同じものは 1 つにする。ページ間の移動でも差し替わる。

同じく `export function meta({ data, params })` で `<meta>` を指定できる。`{ description: "…", "og:title": "…" }` のように返すと、`<meta name="description" content="…">`、`<meta property="og:title" content="…">` になる（`og:` などの Open Graph は `property`、それ以外は `name`）。外側のレイアウトから順に重ね、同じキーは内側・ページのものが勝つ。ページ間の移動でも差し替わる。

API は Elysia のように値をそのまま返せる：文字列ならテキスト、オブジェクトなら JSON、`Response` ならそのまま、何も返さなければ 204。

```ts
export function GET(ctx: Ctx) {
  return { hello: ctx.query.get("name") ?? "world" };
}
```

`ctx` は `method`・`path`・`params`・`query`（初めて使うときに解析）・`header(name)`・`text()`・`json()`・`form()`・`request`（その環境の Request）・`cookies`・`setHeaders()` を持つ。
