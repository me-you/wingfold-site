---
description: Build .wf components with one command and mount them on any page or app; Kit is an optional add-on for full-stack apps.
---

A `.wf` component compiles to a plain ES module with one dependency, `@wingfold/runtime`, so it can go on any page: a static HTML file, a Vite or webpack app, a template rendered by Rails, Laravel or Django, or a corner of an existing React or Vue app. [Kit](/docs/kit) is an add-on for when you want routing, data loading and server rendering handled for you; nothing on this page needs it.

## What Kit adds

| | Wingfold | + Kit |
|---|---|---|
| Components (`.wf`), runes, scoped CSS, WASM output | ✓ | ✓ |
| Where it runs | any page or app | a Wingfold app (`app/routes`) |
| Build | `wingfold build` → ES modules, then your bundler (or none) | `wingfold kit build` |
| Routing | the [SPA router](/docs/spa-router) in the browser (routes in code) | file routes, each page rendered on the server first |
| Data loading, APIs, forms, sessions, i18n | the libraries you already use | built in |
| Server rendering | `wingfold build --ssr` and a few lines of server code ([Server Rendering](/docs/server-rendering)) | automatic |
| Dev server | your bundler's (a page reload on save) | `wingfold kit dev` (HMR that keeps state) |
| Debug panel, DevTools extension | with `wingfold build --dev`: Components, Updates, Page (with the SPA router) | the same, plus Page for server data and Server |

## Install

```sh pm
npm install @wingfold/runtime        # what the built components import (a dependency of your app)
npm install -D @wingfold/cli         # the wingfold command (prebuilt binary; Rust is not needed)
```

## A first component

```wf
<!-- src/Counter.wf -->
<script lang="ts">
  let { label = "Clicks" }: { label?: string } = $props()
  let count = $state(0)
  let doubled = $derived(count * 2)
</script>

<button onclick={() => count++}>{label}: {count}</button>
<p>doubled: {doubled}</p>

<style>
  button { font-weight: 600 }
</style>
```

## Build

```sh pm
npx wingfold build src --out dist-wf
```

```text
src/Counter.wf      → dist-wf/Counter.js
src/lib/Card.wf     → dist-wf/lib/Card.js
src/lib/store.wf.ts → dist-wf/lib/store.js
src/lib/format.ts   → dist-wf/lib/format.js
```

- Give it folders, files or both. A folder takes every `.wf`, `.wf.ts` and `.ts` inside (not `.d.ts`; hidden folders and `node_modules` are skipped), and the output keeps the same subfolders, so imports between them still work
- Imports are rewritten to the output names: `./Card.wf` → `./Card.js`, `./store.wf.ts` → `./store.js`, `./format.ts` → `./format.js`
- Scoped CSS is inside the JS: the first time a component is created, its rules are added to `<head>` as one `<style>` (once per page). There is no CSS file to link
- Each component gets the engine that suits it (static JS by default, WASM for sorting and other heavy work, dynamic JS where JS rewrites arrays); the command prints what it chose and why. A WASM component also writes `<Name>.wasm` next to its `.js` (see [Bundlers & Plain Pages](/docs/bundlers)). [Choosing the Output](/docs/choosing-output) has the options
- Add `dist-wf/` to `.gitignore`: it is regenerated

## Mount

```js
// src/main.js
import { mount } from "@wingfold/runtime";
import Counter from "../dist-wf/Counter.js";

const app = mount(Counter, document.getElementById("app"), { label: "Likes" });
// later: app.destroy() removes it and stops its effects
```

- `mount(Component, target, props)` adds the component at the end of `target` and returns `{ destroy() }`
- Mount as many components, in as many places, as you like; each is independent
- Changing props after mounting, callbacks, shared state and use inside React or Vue: [Using from JavaScript](/docs/using-from-js)

## Scripts for a project

```json
{
  "scripts": {
    "wf": "wingfold build src --out dist-wf",
    "wf:watch": "node --watch-path=src --watch-preserve-output scripts/build-wf.mjs",
    "dev": "wingfold build src --out dist-wf --dev && vite",
    "build": "npm run wf && vite build",
    "check": "wingfold check src --types"
  }
}
```

```js
// scripts/build-wf.mjs: runs again each time something in src/ changes (node --watch-path)
import { execFileSync } from "node:child_process";

execFileSync("wingfold", ["build", "src", "--out", "dist-wf", "--dev"], { stdio: "inherit", shell: process.platform === "win32" });
```

- `wingfold build` has no watch mode of its own; `node --watch-path` (Node.js 22+) re-runs the script on each change. Run `wf:watch` next to your bundler's dev server: the bundler sees `dist-wf/` change and reloads the page
- `npm run check` reports Wingfold's errors and TypeScript's ([Type Checking](/docs/type-checking)); `--types` needs `typescript` installed in the project
- Editors: the VS Code extension and the language server work the same whether or not you use Kit ([Editor Support](/docs/editor-support))

## Debug panel and DevTools

Build with `--dev` while developing, and the page gets the debug panel (the Wingfold logo button at the bottom right, Alt+Shift+D) and works with the [Wingfold DevTools extension](/docs/dev-server#the-browser-extension-wingfold-devtools):

```sh pm
npx wingfold build src --out dist-wf --dev
```

| Tab | `wingfold build --dev` | `wingfold kit dev` |
|---|---|---|
| Components: the tree of components with their elements and text, props, `$state` (editable), `$derived`, "Pick on page" | ✓ | ✓ |
| Updates: each change of a `$state`, "Flash updates" | ✓ | ✓ |
| Page | with the [SPA router](/docs/spa-router): the route, `params`, `query`, `data`, the pages shown | what the server gave the page, the pages shown |
| Server: where the time went on the server for each request | | ✓ |

- `--dev` wraps each component so it tells the panel when it is created (its source file, props, `$state` and `$derived`), and imports `@wingfold/runtime/dev`. Build without `--dev` for production: none of this is in the output
- It works whatever serves the page: Vite, a plain page with an import map (with `--runtime /wingfold/index.js`, the panel comes from `/wingfold/dev.js`), your own server
- The panel and the extension are the same as with Kit: see [Dev Server & DevTools](/docs/dev-server) for what each tab shows

## What comes with Kit only

- HMR that keeps state: with `wingfold build`, a change reloads the page
- Pages rendered on the server with file routes, `load` on the server, form actions, sessions, i18n and the rest of Kit, and the Server tab of the debug panel
- When an app grows into pages, data and APIs, [Kit](/docs/kit) takes the same `.wf` files as they are

## Next

- [Bundlers & Plain Pages](/docs/bundlers): Vite, a page with no build step, loading WASM
- [Using from JavaScript](/docs/using-from-js): props from outside, callbacks, shared state, inside React and Vue
- [SPA Router](/docs/spa-router): pages in the browser, routes in code
- [Server Rendering](/docs/server-rendering): HTML on the server, then hydration in the browser
