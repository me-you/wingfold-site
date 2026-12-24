---
description: Render pages to files at build time. They work on static hosting too.
---

`export const prerender = true` in `+page.ts` makes `wingfold kit build` render the page once into a file (in `+layout.ts`, every page below; `false` on a page wins).

```ts
// routes/docs/[slug]/+page.ts
export const prerender = true;

// routes with parameters list what to make
export function entries() {
  return [{ slug: "intro" }, { slug: "routing" }];
}

export function load(ctx: Ctx) { … }
```

```text
/             → dist/client/index.html      and dist/client/__data.json
/about        → dist/client/about.html      and dist/client/about/__data.json
/docs/intro   → dist/client/docs/intro.html and dist/client/docs/intro/__data.json
```

- **Every** Promise `load` returns (nested ones too) is awaited before rendering. The files hold the values, and `{#await}` shows its `{:then}` part from the start
- **Node, Bun, Deno**: a GET for the page (without a query) returns the file as it is (neither `load` nor rendering runs). With a query (`/about?x=1`), or a path not in `entries()` (`/docs/zzz`), the page is rendered on request as usual
- **Cloudflare Workers**: `dist/client` is Static Assets, so the files are served without going through the Worker. **They also work on static hosting with no server**
- **Navigation**: for prerendered routes the router fetches `/<path>/__data.json` (works on static hosting too). If it is missing (a path not in `entries()`), it asks the server as usual
- Prerendering runs the built server (`dist/server/_wf/kit/prerender.js`) with **Node.js** (or Bun; `WF_JS` can name one). Apps without prerendered pages run nothing
- Not possible (the build fails): pages with form actions, pages that set cookies, pages whose status is not 200 (`redirect()`, `error()`), routes with parameters but no `entries()`
- During prerendering, `ctx` is a GET with no cookies and no headers. If a layout's `load` reads cookies, the file holds the "no cookies" result
