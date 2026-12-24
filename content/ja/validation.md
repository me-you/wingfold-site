---
description: v や Standard Schema に対応したライブラリで入力の形を書き、エンドポイントごとにミドルウェアと検証を付けられます。
---

## 入力の検証（`v` と Standard Schema）

`@wingfold/kit` の `v` で入力の形を書ける（依存なし）。zod・valibot・ArkType など [Standard Schema](https://standardschema.dev) に従うライブラリのスキーマもそのまま使える（`v` も Standard Schema）。

```ts
import { type Infer, v } from "@wingfold/kit";

export const NewTodo = v.object({
  title: v.string({ min: 1, max: 50 }),           // 前後の空白は落とす
  priority: v.enum(["low", "normal", "high"]).default("normal"),
  due: v.string({ pattern: /\d{4}-\d{2}-\d{2}/ }).optional(),
  tags: v.array(v.string(), { max: 3 }).optional(),
});
export type NewTodo = Infer<typeof NewTodo>;      // 出力の型。InferInput は送る側の型
```

- `v.string({ min, max, email, url, pattern })`・`v.number({ min, max, int })`・`v.int()`・`v.boolean()`・`v.enum([...])`・`v.literal(x)`・`v.array(item, { min, max })`・`v.object(shape, { strict })`・`v.file({ maxBytes, types })`・`v.custom(test)`。`.optional()`・`.nullable()`・`.default(x)`・`.refine(ok, message)`
- フォーム・クエリ・パスの値は文字列なので、`v` は `"42"` を数、`"on"`（チェックボックス）を真偽値、同じ名前の項目を配列として読む（`a.b`・`items.0.q` は入れ子）。zod では `z.coerce` を
- 問題は `{ path: "items.0.title", message: "Required" }` の形で返る（メッセージは英語）

## エンドポイント単位のミドルウェアと検証（`endpoint()`・`action()`）

```ts
// app/routes/api/todos/+server.ts
import { endpoint, rateLimit, v } from "@wingfold/kit";
import { auth } from "../../../lib/auth.server.ts";

export const GET = endpoint({ query: v.object({ done: v.boolean().optional(), limit: v.int({ max: 100 }).default(20) }) }, (ctx, { query }) =>
  todos.filter((t) => query.done === undefined || t.done === query.done).slice(0, query.limit),
);

export const POST = endpoint({ use: [auth, rateLimit({ max: 5 })], body: NewTodo }, (ctx, { body }) =>
  save({ ...body, owner: ctx.locals.user.name }),    // ctx.locals.user に型が付く
);
```

- `use`：そのメソッドだけに入るミドルウェア（順に外側から）。`params`・`query`・`body`：検証してから handler に渡す。合わないときは 400 `{ error: "invalid", where: "body", issues: [...] }`
- `body` は JSON でもフォーム（urlencoded・multipart）でもよい
- `derive((ctx) => ({ user }))`：`ctx.locals` に値を足すミドルウェア。`use` に入れると handler の `ctx.locals.user` に型が付く。`error(401)` で止められる。`Handle` でもあるので `hooks.ts`・`+middleware.ts` でも使える
- `hooks.ts`・`+middleware.ts` が入れる値の型は `declare global { namespace WF { interface Locals { user?: User } } }` で書く
- フォームのアクション：`action({ use, form: Schema }, (ctx, data) => …)`。合わないときはページの `form` に `{ invalid: true, issues, errors: { name: "…" }, values }`（400）。`errors` は項目ごとの最初のメッセージ、`values` は送られた値（フォームに入れ直す用）
