---
description: ビルド時にページをファイルにしておけます。サーバーのない静的ホスティングでも動きます。
---

`+page.ts` に `export const prerender = true` と書くと、`wingfold kit build` がそのページを 1 回描いてファイルにする（`+layout.ts` に書けばその下のすべてのページ。ページ側の `false` が優先）。

```ts
// routes/docs/[slug]/+page.ts
export const prerender = true;

// パラメーターのあるルートは、作るものを並べる
export function entries() {
  return [{ slug: "intro" }, { slug: "routing" }];
}

export function load(ctx: Ctx) { … }
```

```text
/             → dist/client/index.html     と dist/client/__data.json
/about        → dist/client/about.html     と dist/client/about/__data.json
/docs/intro   → dist/client/docs/intro.html と dist/client/docs/intro/__data.json
```

- `load` が返す Promise は（入れ子のものも）**すべて待ってから**描く。ファイルには値が入っていて、`{#await}` は最初から `{:then}` の部分になる
- **Node・Bun・Deno**：そのページへの GET（クエリなし）はファイルをそのまま返す（`load` も描画も走らない）。クエリ付き（`/about?x=1`）や、`entries()` にないパス（`/docs/zzz`）は、いつもどおりその場で描く
- **Cloudflare Workers**：`dist/client` が Static Assets なので、ファイルは Worker を通らずに配信される。**サーバーなしの静的ホスティングにもそのまま置ける**
- **ページ間の移動**：ルーターは事前レンダリングのルートでは `/<パス>/__data.json` を取りに行く（静的ホスティングでも動く）。なければ（`entries()` にないパス）サーバーにいつもどおり聞く
- 事前レンダリングは、ビルドしたサーバー（`dist/server/_wf/kit/prerender.js`）を **Node.js**（なければ Bun、`WF_JS` で指定も）で動かして行う。事前レンダリングのページがないアプリでは何も動かさない
- できないもの（ビルドが失敗する）：フォームのアクションがあるページ、Cookie を設定するページ、200 以外になるページ（`redirect()`・`error()`）、`entries()` のないパラメーター付きのルート
- 事前レンダリングのときの `ctx` は、Cookie もヘッダーもない GET。レイアウトの `load` が Cookie を読んでいても、ファイルには「Cookie なし」の結果が入る
