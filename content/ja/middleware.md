---
description: hooks.ts はすべてのリクエストを包み、+middleware.ts はフォルダ以下のすべてのルートに効きます。
---

## リクエストのフック（`app/hooks.ts`）

`app/hooks.ts` から `handle` を出すと、ページ・データだけの要求・API のすべての要求の前後に入る（静的ファイルには入らない）。

```ts
import { type Ctx, type Result, error } from "@wingfold/kit";

export async function handle(ctx: Ctx, next: () => Promise<Result>): Promise<Result> {
  ctx.locals.user = await session(ctx.cookies.get("sid"));   // load・アクション・API で ctx.locals.user
  if (ctx.path.startsWith("/admin") && !ctx.locals.user) error(403, "ログインしてください");
  const r = await next();
  r.headers = { ...r.headers, "x-request-id": crypto.randomUUID() };
  return r;
}
```

- `redirect()`・`error()` は `load` の中と同じように答える（エラーページはレイアウトの中に出る）
- `hooks.ts` がないアプリでは何も足されない（速さは変わらない）
- 4 つの実行環境すべてで動く。Node の 103 Early Hints は、ページの GET で `load` がまだ終わっていないときだけ送る（フックがあっても同じ。その待ちがなければ送らない）

## ミドルウェア（フォルダごとの `+middleware.ts`）

ルートのフォルダに `+middleware.ts` を置くと、その `handle` がそのフォルダ以下のページ・データだけの要求・アクション・API に入る。書き方は `hooks.ts` と同じ。

```ts
// app/routes/api/+middleware.ts：/api 以下の API に CORS
import { type Handle, error, sequence } from "@wingfold/kit";

const cors: Handle = async (ctx, next) => {
  if (ctx.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
  const r = await next();
  r.headers = { ...r.headers, "access-control-allow-origin": "*" };
  return r;
};
const auth: Handle = (ctx, next) => (ctx.locals.user ? next() : error(401, "ログインしてください"));

export const handle = sequence(cors, auth);
```

- 順番：`app/hooks.ts` → `routes/+middleware.ts` → `routes/api/+middleware.ts` → … → ルート。外側が先に要求を見て、最後に結果を見る
- `handle` は `Result` のほかに `Response` も返せる（その場で答える。プリフライト・レート制限など）。`redirect()`・`error()` も使える
- `sequence(a, b, c)` で `handle` を重ねられる（`hooks.ts` でも使える）
- 定義していないメソッドの要求（`OPTIONS` など）もミドルウェアを通ってから 405 になる。Bun でも同じ
- 事前レンダリングのページはファイルから返すので、要求のときには入らない（ビルドのときに 1 回通る）。見つからないパス（404）には `hooks.ts` だけが入る
- `+middleware.ts` はサーバーだけで動き、クライアントには配らない
