---
description: ビルドが API から app/$api.ts を作るので、ページから型付きの関数で API を呼べます。
---

`wingfold kit build`（と `wingfold kit dev`）は `routes/**/+server.ts` から `app/$api.ts` を書く。ページから型の付いた呼び出しでエンドポイントを使える。`wingfold check --types` も同じファイルを書く。

```ts
import { api, ApiError } from "../../$api.ts";

const todos = await api("/api/todos").GET({ query: { limit: 10 } });   // 型：GET が返す値（Date は文字列に）
await api("/api/todos").POST({ body: { title: "牛乳" } });             // body の型：NewTodo の入力（priority は省ける）
await api("/api/todos/:id").PATCH({ params: { id: 3 }, body: { done: true } });
```

- パスはサーバーが照合する形（`[id]` は `:id`）。存在しないパス・メソッド、足りない `params`・`body`、型の合わない値は型エラー
- `endpoint()` の handler：引数は `params`・`query`・`body` のスキーマの入力の型、戻り値は handler の値を JSON にした型。ふつうの `export function GET(ctx)`：戻り値の型だけ
- 2xx 以外は `ApiError`（`status` と、JSON ならその中身の `body`）を投げる。`body` に `FormData` も渡せる
- ブラウザ用（相対 URL で `fetch`）。サーバーの `load` からは関数を直接呼ぶ
- 型は `import type` だけなので、サーバーのコードはクライアントに入らない。中身が変わったときだけ書き直す（`wingfold kit dev` の監視が回り続けない）
