---
description: Kit builds the server and the client from the routes folder: server rendering, a client-side router and API endpoints.
---

`wingfold kit build app --out dist` builds both the server and the client from the routes folder, with the same file layout as SvelteKit:

```text
app/routes/+page.wf              → the page /
app/routes/+page.ts              → the page's data: export function load(ctx); the page receives it as data
app/routes/users/[id]/+page.wf   → /users/:id (the page receives params)
app/routes/api/hello/+server.ts  → an API: export function GET / POST / … (ctx)
app/routes/+layout.wf            → the frame of every page below (the page goes where {@render children()} is)
app/routes/+layout.ts            → the frame's data: export function load(ctx); the frame receives it as data
app/routes/+error.wf             → the error page ([Errors & Redirects](/docs/errors-redirects)); the top one is also used for URLs no route matches
app/routes/(group)/…             → folders in ( ) are not part of the URL
```

`export function title({ data, params })` in `+page.ts` or `+layout.ts` becomes the page's `<title>` (the page's wins; otherwise the innermost layout's, then outward; otherwise the `--title` value).

`export function links({ data, params })` sets `<link>` elements: return something like `[{ rel: "canonical", href: "…" }, { rel: "icon", href: "/favicon.svg" }]` (attributes as they are). They are listed from the outermost layout inward, duplicates merged, and replaced when moving between pages.

Likewise, `export function meta({ data, params })` sets `<meta>`. Returning `{ description: "…", "og:title": "…" }` gives `<meta name="description" content="…">` and `<meta property="og:title" content="…">` (Open Graph keys such as `og:` use `property`, others `name`). They are merged from the outermost layout inward; for the same key, the inner one (and the page) wins. Replaced when moving between pages.

An API can return values as they are, as in Elysia: a string is text, an object is JSON, a `Response` is sent as it is, and returning nothing gives 204.

```ts
export function GET(ctx: Ctx) {
  return { hello: ctx.query.get("name") ?? "world" };
}
```

`ctx` has `method`, `path`, `params`, `query` (parsed on first use), `header(name)`, `text()`, `json()`, `form()`, `request` (the platform's Request), `cookies` and `setHeaders()`.
