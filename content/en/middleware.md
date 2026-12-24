---
description: hooks.ts wraps every request; +middleware.ts applies to every route below its folder.
---

## Request hooks (`app/hooks.ts`)

`handle` exported from `app/hooks.ts` wraps every request for pages, data and APIs (not static files).

```ts
import { type Ctx, type Result, error } from "@wingfold/kit";

export async function handle(ctx: Ctx, next: () => Promise<Result>): Promise<Result> {
  ctx.locals.user = await session(ctx.cookies.get("sid"));   // ctx.locals.user in load, actions and APIs
  if (ctx.path.startsWith("/admin") && !ctx.locals.user) error(403, "Login required");
  const r = await next();
  r.headers = { ...r.headers, "x-request-id": crypto.randomUUID() };
  return r;
}
```

- `redirect()` and `error()` answer as they do inside `load` (the error page appears inside the layout)
- An app without `hooks.ts` gets nothing extra (no slowdown)
- Works on all four runtimes. On Node, 103 Early Hints for a page GET are sent only while `load` has not finished yet; hooks do not change this (without such a wait, none is sent)

## Middleware (`+middleware.ts` per folder)

`handle` in a `+middleware.ts` in a routes folder wraps page, data, action and API requests under that folder. It is written like `hooks.ts`.

```ts
// app/routes/api/+middleware.ts: CORS for the APIs under /api
import { type Handle, error, sequence } from "@wingfold/kit";

const cors: Handle = async (ctx, next) => {
  if (ctx.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
  const r = await next();
  r.headers = { ...r.headers, "access-control-allow-origin": "*" };
  return r;
};
const auth: Handle = (ctx, next) => (ctx.locals.user ? next() : error(401, "Login required"));

export const handle = sequence(cors, auth);
```

- Order: `app/hooks.ts` → `routes/+middleware.ts` → `routes/api/+middleware.ts` → … → the route. The outer ones see the request first and the result last
- `handle` can return a `Response` besides a `Result` (answering right there: preflights, rate limits and so on). `redirect()` and `error()` work too
- `sequence(a, b, c)` stacks handles (in `hooks.ts` too)
- Requests for methods a route does not define (`OPTIONS` and the like) pass through the middleware before getting 405. The same on Bun
- Prerendered pages are served from files, so middleware does not run per request (it runs once at build time). Paths that are not found (404) go through `hooks.ts` only
- `+middleware.ts` runs only on the server and is never sent to the client
