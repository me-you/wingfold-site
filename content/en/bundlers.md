---
description: Use built Wingfold components with Vite or another bundler, or on a plain HTML page with an import map and no build step, and choose how WASM is loaded.
---

What `wingfold build` writes is standard ES modules that import `@wingfold/runtime`. Anything that understands ES modules can use them.

## Vite

With [`@wingfold/vite`](https://www.npmjs.com/package/@wingfold/vite), import `.wf` files as they are. For Vite 8.

```sh pm
npm install @wingfold/runtime
npm install -D @wingfold/vite vite
```

```js
// vite.config.js
import { defineConfig } from "vite";
import wingfold from "@wingfold/vite";

export default defineConfig({ plugins: [wingfold()] });
```

```html
<!-- index.html -->
<!doctype html>
<html lang="en">
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>
```

```js
// src/main.js
import { mount } from "@wingfold/runtime";
import App from "./App.wf";

mount(App, document.getElementById("app"), { title: "Hello from Vite" });
```

```sh pm
npx vite                   # the dev server
npx vite build             # for production, into dist/
```

- An edited component is swapped in place. Its `$state` values stay as long as their names and order do
- Compile errors show in Vite's overlay with the place in the `.wf` file. Source maps point into `.wf` files
- In a build, CSS goes to the page's CSS file; WebAssembly and the workers of `$derived.heavy` become files of their own
- `wingfold({ devtools: true })` shows [the debug panel](/docs/setup#debug-panel-and-devtools) in dev
- For TypeScript, add `@wingfold/runtime/env` and `@wingfold/vite/client` to `types` in `tsconfig.json` to type `.wf` imports

## Other bundlers

Import the JavaScript that `wingfold build` writes. webpack, Rollup, esbuild and Parcel take it as it is: there is nothing Wingfold-specific to configure. The one thing to check is WASM loading (below).

```sh pm
npm install -D @wingfold/cli
npx wingfold build src --out dist-wf
```

```js
import App from "../dist-wf/App.js";
```

## A page with no build step

The runtime is also published as plain JavaScript (`node_modules/@wingfold/runtime/dist/`), so a page can load everything straight from the server with an [import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap).

```sh
npx wingfold build src --out public/wf
cp -r node_modules/@wingfold/runtime/dist public/wingfold    # index.js and the files it imports
```

```html
<!-- public/index.html -->
<!doctype html>
<html lang="en">
  <head>
    <script type="importmap">
      {
        "imports": {
          "@wingfold/runtime": "/wingfold/index.js",
          "@wingfold/runtime/engine": "/wingfold/engine.js",
          "@wingfold/runtime/engine-worker": "/wingfold/engine-worker.js",
          "@wingfold/runtime/heavy": "/wingfold/heavy.js"
        }
      }
    </script>
  </head>
  <body>
    <div id="app"></div>
    <script type="module">
      import { mount } from "@wingfold/runtime";
      import App from "/wf/App.js";

      mount(App, document.getElementById("app"), { title: "Hello without a bundler" });
    </script>
  </body>
</html>
```

- Copy the whole `dist` folder: its files import each other
- The other three are parts of the runtime that only some components import (lists of records and WebAssembly, `<script worker>`, `$derived.heavy`); the browser fetches them when a component does
- Instead of an import map, `--runtime` writes another specifier into the output: `wingfold build src --out public/wf --runtime /wingfold/index.js` gives `import * as $ from "/wingfold/index.js"`
- This suits server-rendered sites (Rails, Laravel, Django, WordPress…) that want a few interactive parts without a JS toolchain in production: build the components once, commit or deploy `public/wf/` and `public/wingfold/`, and put `<div id="…">` plus the module script in the template
- Each module is a separate request; with HTTP/2 that is usually fine for a handful of components. For many, use a bundler

## Loading WASM

A component that the compiler moves to WebAssembly (or that you build with `--wasm`) needs its `.wasm`. `--wasm-load` decides how it is loaded:

| `--wasm-load` | Files | Use it with |
|---|---|---|
| `fetch` (default) | `Board.js` + `Board.wasm` | plain pages (serve `.wasm` as `application/wasm`), Vite (it sees `new URL("./Board.wasm", import.meta.url)`, copies the file into `assets/` and rewrites the URL) |
| `embed` | `Board.js` only (the WASM inside as base64, about 1.33× the size) | bundlers that do not handle `new URL(…, import.meta.url)`, or when you want one file |
| `import` | `Board.js` + `Board.wasm`, loaded with `import … from "./Board.wasm"` | Cloudflare Workers, and bundlers set up to import `.wasm` |

- The `.wasm` must stay next to its `.js` (the output does this; when copying, copy both)
- Not sure? Build with `--static-js`: no WASM at all, the same behaviour, often only a little slower. [Choosing the Output](/docs/choosing-output) and [WASM Output](/docs/wasm-output) explain when WASM pays off
