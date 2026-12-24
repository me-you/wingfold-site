---
description: エンドポイントのスキーマから OpenAPI 3.1 のドキュメントを作り、確認用のページも出せます。
---

`endpoint()` に渡したスキーマから、エンドポイントの OpenAPI 3.1 の文書を作る。`app/wf.json` で有効にする：

```json
{ "openapi": { "title": "Wingfold demo API", "version": "1.0.0", "docs": "/api-docs" } }
```

- `/openapi.json`（`path` で変えられる）で文書を返す。最初のリクエストで一度だけ作って保持する
- `docs`：そのパスで Swagger UI（jsDelivr から読む）を出す。省くと `wingfold kit dev` のときだけ `/api-docs` に出し、本番のビルドでは出さない（`false` で開発時も出さない）
- `"openapi": true` だけでもよい（タイトルはアプリの名前、バージョンは 1.0.0）。`description`・`servers` も書ける
- 既存のルートと同じパスはビルドが止まる

文書に入るもの：

| | |
|---|---|
| パス | `+server.ts` のルート（`[id]` は `{id}`）とメソッド。ページは入らない |
| `params`・`query` | パラメーターと、その型・範囲・既定値・必須か。`endpoint()` を使わない関数は、パスのパラメーターを文字列として |
| `body` | JSON とフォーム（ファイルがあれば multipart）の本文 |
| `response` | 返す値のスキーマ（文書のためだけで、検証はしない） |
| `doc` | `summary`・`description`・`tags`・`deprecated`、ほかの応答（`{ 404: "ありません" }`） |
| 400 | 入力のスキーマがあるときは、検証エラーの形も |

```ts
export const GET = endpoint(
  { params: v.object({ id: v.int({ min: 1 }) }), response: TodoOut, doc: { summary: "Todo を 1 件", tags: ["todos"], responses: { 404: "ありません" } } },
  (_ctx, { params }) => todos.find((t) => t.id === params.id) ?? error(404, "ありません"),
);
```

- スキーマは Standard JSON Schema（`~standard.jsonSchema`）で JSON Schema にする。`v` も対応した（`S["~standard"].jsonSchema.input({ target: "draft-2020-12" })`、draft-07 も）。zod 4・ArkType はそのまま、valibot は `toStandardJsonSchema()` を通す。対応しないスキーマは「何でもよい」になる
- `v.custom(test, message, schema)` の 3 つ目で、その JSON Schema を書ける（`{ type: "string", format: "date-time" }` など）
- `securityHeaders({ csp })` で CSP を付けているときは、Swagger UI のページに jsDelivr を許可する
