---
description: Render Wingfold components to HTML on your own server (Node.js, Bun, Deno, Express, Hono…) and hydrate them in the browser.
---

Server rendering works with Wingfold on its own. Build the components twice, once for the server and once for the browser; the server version is a function that returns HTML, and the browser version takes that HTML over (hydration) instead of drawing it again.

```text
src/App.wf ──wingfold build --ssr──▶ server/App.js   App(props, r) → "<h1>…</h1>…"   (on the server)
           └─wingfold build────────▶ dist-wf/App.js  hydrate(App, el, props)          (in the browser)
```

## 1. Build for both sides

```sh pm
npx wingfold build src --out server --ssr --runtime @wingfold/runtime/server
npx wingfold build src --out dist-wf --wasm-load embed
```

- `--wasm-load embed` for the browser embeds WebAssembly in the JS. The server in this example serves only `/client.js`, so this keeps components that become WASM working. To serve `.wasm` as separate files, drop the option and serve the `.wasm` files with the browser JS ("Loading WASM" in [Bundlers & Plain Pages](/docs/bundlers))
- `--ssr` writes functions that return strings: no DOM, no effects, no WASM (the server build is always plain JS)
- `--runtime @wingfold/runtime/server` makes them import the server half of the runtime
- `.wf.ts` and `.ts` files are built for each side too, so imports between them work on both

## 2. Render on the server

```js
// server.js (Node.js; the same code runs on Bun and Deno)
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { context } from "@wingfold/runtime/server";
import App from "./server/App.js";

const client = readFileSync(new URL("./public/client.js", import.meta.url));

createServer((req, res) => {
  if (req.url === "/client.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(client);
  }
  const props = { title: "Hello from the server" };
  const r = context();             // collects the CSS of the components that rendered
  const html = App(props, r);
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html>
<html lang="en">
  <head>
    <style>${r.styles()}</style>
  </head>
  <body>
    <div id="app"><!--[-->${html}<!--]--></div>
    <script type="application/json" id="props">${JSON.stringify(props).replace(/</g, "\\u003c")}</script>
    <script type="module" src="/client.js"></script>
  </body>
</html>`);
}).listen(3000);
```

- `App(props, r)` renders synchronously and returns the HTML. Text and attribute values are escaped
- `context()` gives `r`: each component rendered adds its scoped CSS once, and `r.styles()` returns it all. Put it in `<head>` so the page is styled before any JS runs. Use a new `context()` for each request
- **Wrap the HTML in `<!--[-->` and `<!--]-->`.** `hydrate` looks for these markers to find the region it takes over
- Pass the props the server used to the browser (here as JSON in a `<script>`; `<` is escaped so a value cannot close the tag)
- Any server that can return a string works the same: in Express `res.send(page)`, in Hono `c.html(page)`, in a Bun or Deno `fetch` handler `new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } })`

## 3. Hydrate in the browser

```js
// client.js
import { hydrate } from "@wingfold/runtime";
import App from "./dist-wf/App.js";

const props = JSON.parse(document.getElementById("props").textContent);
hydrate(App, document.getElementById("app"), props);
```

```sh pm
npm install -D esbuild
npx esbuild client.js --bundle --format=esm --outfile=public/client.js
```

- `hydrate` walks the server's HTML and the component together: the existing elements are kept (no nodes are created for them) and events and effects are attached to them. After this the page behaves exactly as if it had been mounted
- Use the same props as the server. If the HTML does not match what the component would render, Wingfold logs one warning (`the server's HTML does not match, so the page is rendered again`) and renders from scratch, so a mismatch never leaves a broken page
- Any bundler works for the client (Vite with `build.lib` or an extra entry, Rollup, webpack…), or none, with an import map ([Bundlers & Plain Pages](/docs/bundlers))
- `hydrate` returns `{ destroy() }` like `mount`; `hydrate_props` takes getters like `mount_props` ([Using from JavaScript](/docs/using-from-js))

## Several components on one page

Each region is rendered and hydrated on its own, so a server-rendered page can have any number of them (islands):

```js
// server: one context for the page, one region per component
const r = context();
const cart = Cart({ items }, r);
const search = Search({ q }, r);
// … <div id="cart"><!--[-->${cart}<!--]--></div> … <div id="search"><!--[-->${search}<!--]--></div>
```

```js
// browser
hydrate(Cart, document.getElementById("cart"), cartProps);
hydrate(Search, document.getElementById("search"), searchProps);
```

## Things to know

- **Module state is shared between requests.** A `$state` at the top level of a `.wf.ts` file lives once per server process, so every request sees the same value. Keep per-request or per-user data in props, not in module state
- `$effect` does not run on the server (it runs in the browser after hydration). Code that needs `window` or `document` belongs in `$effect` or event handlers
- Rendering is synchronous: load data before calling `App(props, r)` and pass it as props. `{#await}` blocks render their pending branch on the server
- Components that use WASM in the browser render the same HTML on the server from plain JS, then hydrate with their WASM engine
- What Kit adds on top of this: routing, `load` functions, streaming, page caching, prerendering and the rest. When you find yourself writing those, see [Kit](/docs/kit) and [Rendering & Hydration](/docs/rendering)
