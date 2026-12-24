---
description: Common problems, why they happen and how to fix them: the command, hydration, WASM, the debug panel, the SPA router and deployment.
---

When an error has a code, look it up in the [Error Reference](/docs/errors) first.

## `wingfold` is not found

`command not found: wingfold` or `Executable not found in $PATH: "wingfold"`.

- Install `@wingfold/cli` in the project (`npm install -D @wingfold/cli`). npm scripts and `npx wingfold` use the one in `node_modules/.bin`
- The binary for your platform (`@wingfold/cli-<os>-<cpu>`) comes through `optionalDependencies`; check that they were not skipped (`--no-optional` and the like)
- To use a binary you built yourself, put its path in `WF_BINARY`

## "the server's HTML does not match"

The HTML rendered on the server is not what the component would render in the browser, so it was rendered again. The page is right, but the speed of taking over (hydration) is lost.

- **Different props**: pass the same props on the server and in the browser ([Server Rendering](/docs/server-rendering))
- **No markers**: when rendering on your own server, wrap the HTML in `<!--[-->` and `<!--]-->`
- **Values that change on each render**: `Date.now()`, `Math.random()`, the window's size… differ between server and browser. Set browser-only values inside `$effect`
- **Components meant for the browser only**: with Kit, `<script lang="ts" ssr="client">`

## A `.wasm` does not load

- **A plain server**: serve `.wasm` as `application/wasm`, and check that the `.wasm` is next to its `.js` (not left out when copying)
- **Bundlers**: if yours does not handle `new URL("./X.wasm", import.meta.url)`, build with `--wasm-load embed` (inside the JS)
- **Cloudflare Workers**: when output of `wingfold build --wasm` runs inside a Worker, use `--wasm-load import`, since WASM cannot be compiled from bytes at run time there. A Kit app on Workers is not affected (the browser fetches the `.wasm` as usual, and server rendering is JS)
- When in doubt, `--static-js` uses no WASM at all ([Bundlers & Plain Pages](/docs/bundlers))

## The debug panel does not appear

- Production builds do not include it. It comes with `wingfold kit dev`, or with `wingfold build --dev`
- The logo button at the bottom right, or Alt+Shift+D (Option+Shift+D on a Mac), opens and closes it
- The same when the browser extension says the page has no Wingfold debugging information (was `--dev` left out?)

## A value changed from outside does not show

- A plain object given to `mount(Comp, el, { title })` is not followed when it changes later. Give props that change through `mount_props` and signals ([Using from JavaScript](/docs/using-from-js))
- From plain JS, read state of a `.wf.ts` with `get(counter)` and change it through the functions the module exports
- Updates are applied together in a microtask; call `flush()` before checking the DOM right away (in tests, for example)

## Reloading an SPA page gives 404

With `mode: "history"` (the default), reloading makes the browser ask the server for `/users/1` and the like. Have the server return `index.html` for every path, or use `mode: "hash"` ([SPA Router](/docs/spa-router)).

## Styles do not apply, or apply elsewhere

- `<style>` applies only inside its component by default. Wrap what should reach child components or the whole page in `:global()`
- Class names built at run time (`` `bg-${color}-500` ``…) can be removed as unused. With Kit, list them in `css.safelist` in `wf.json` ([Assets, CSS & Images](/docs/assets))

## `wingfold check --types` reports no type errors

Check that TypeScript is installed in the project (`npm install -D typescript`). `--tsc` picks a `tsc` to use ([Type Checking](/docs/type-checking)).

## Still the old version after a rebuild

- `npm start` (the production server) may keep serving the files it started with: restart it after a build
- If the browser cache holds the old files, reload without the cache

## Cannot log in to Cloudflare

When `wrangler login` says `request_forbidden` or `No CSRF value available in the session cookie`, log in with a device code (`npx wrangler@4 login --device`) or use an API token (`CLOUDFLARE_API_TOKEN`) ([Deploying](/docs/deploying)).
