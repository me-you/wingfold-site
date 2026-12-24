---
description: What Kit cannot do yet.
---

- `<script>` in `<head>` is only external files (`src`) and JSON-LD. Inline scripts are not supported (with CSP in mind; if needed, make it a static file and use `src`)
- External scripts loaded once stay when moving between pages (for the reason above)
- `$state` and `$derived` also work inside functions (of components and `.wf.ts` modules): each call makes its own. Hand them out through getters (`return { get n() { return n }, add() { n++ } }`)
- `$state` written at the top of a `.wf.ts` module is shared across requests on the server (pass per-request state from `load`)
- Type-checking the Bun and Node adapters themselves needs their type definitions (bun-types, @types/node)
- A rejected Promise in the `load` of a prerendered page fails the build (`{:catch}` is not rendered into the file)
- Workers Static Assets ignore queries, so prerendered pages are served from files even with a query (Node, Bun and Deno render them on request)
