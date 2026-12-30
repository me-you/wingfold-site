---
description: Everything Wingfold can do, by way of using it: which features each one has, and where each is explained.
---

## Four ways to use it

| Way | What you use | Suited for |
|---|---|---|
| UI framework | `wingfold build` + `@wingfold/runtime` | components in part of a page or app you already have (React, Vue, server templates) |
| SPA | the above + `@wingfold/runtime/spa` | apps that move between pages in the browser; static hosting is enough |
| SSR on your own server | the above + `wingfold build --ssr` + `hydrate` | HTML rendered by your server (Express, Hono, …), taken over in the browser |
| Kit | `wingfold kit` | full-stack apps: routes from files, pages rendered on the server |

"Where" in the tables below is **All** (all four), **SPA**, **SSR** (your own server and Kit) or **Kit** (Kit only).

## Components

| Feature | What it is | Where | More |
|---|---|---|---|
| `.wf` components | `<script>`, markup and `<style>` in one file | All | [Components](/docs/components) |
| Reactive values | `$state`, `$derived`, `$effect`, `$props`, and `$derived.heavy` computed in a Web Worker | All | [Components](/docs/components) |
| Blocks | `{#if}`, `{#each … (key)}`, `{#await}`, `{#snippet}` / `{@render}` | All | [Components](/docs/components) |
| Bindings and events | `bind:value`, `bind:checked`, `bind:this`, `class:name`, `onclick` and the other events | All | [Components](/docs/components) |
| Scoped CSS | `<style>` applies only inside its component by default; `:global()` for the whole page | All | [Components](/docs/components) |
| Context | `$context` passes values from a parent to its descendants | All | [Components](/docs/components) |
| Shared state | runes at the top level of a `.wf.ts` file, used by several components and by plain JS | All | [Using from JavaScript](/docs/using-from-js) |
| Code that always runs in JS | `<script host>` (fetch, reading the DOM, other libraries) | All | [Components](/docs/components) |
| Other frameworks' components | React and Vue components as islands inside, headless libraries such as TanStack Table | All | [Using npm Libraries](/docs/npm-libraries) |

## Compiler and output

| Feature | What it is | Where | More |
|---|---|---|---|
| No virtual DOM | the output writes to exactly the DOM a changed value affects | All | [How the Compiler Works](/docs/compiler) |
| An engine per component | dynamic JS with run-time tracking (the smallest output) for components with a few values; static JS with the update order fixed at compile time for components with a list of records; WebAssembly for sorting arrays, deriveds that walk an array every time and long chains of deriveds; `wingfold build` prints the choice and the reason | All | [Choosing the Output](/docs/choosing-output) |
| WASM output | numbers, strings, arrays and structs kept in WASM, one dependency graph with JS | All | [WASM Output](/docs/wasm-output) |
| Loading WASM | `fetch` (default), `import` (Workers, bundlers), `embed` (one file) | All | [Bundlers & Plain Pages](/docs/bundlers) |
| Web Workers | `$derived.heavy` computes a derived value, `<script worker>` a component's WASM part, in a Worker; without Workers, the main thread gives the same result | All | [Web Workers](/docs/workers) |
| Building folders | `wingfold build src` keeps the subfolders and rewrites the imports | All | [Setup](/docs/setup) |
| No bundler needed | the output is plain ES modules; an import map is enough | All | [Bundlers & Plain Pages](/docs/bundlers) |

## Routing

| Feature | What it is | Where | More |
|---|---|---|---|
| SPA router | routes in code: `:id`, `:slug?`, `*rest`, nested `children`, `load` in the browser, lazy pages, `redirect`, `title`, history or hash mode | SPA | [SPA Router](/docs/spa-router) |
| Routes from files | `+page.wf`, `+layout.wf`, `[id]` and `(group)` folders in `app/routes/` | Kit | [Project Structure](/docs/project-structure) |
| Layouts that stay | levels two pages share keep their DOM and `$state` when moving between them | SPA, Kit | [Layouts & Navigation](/docs/routing) |
| Links taken over | plain `<a href>` moves without reloading the page | SPA, Kit | [Layouts & Navigation](/docs/routing) |
| Errors and redirects | `error()`, `redirect()` and `+error.wf` | Kit | [Errors & Redirects](/docs/errors-redirects) |

## Server rendering

| Feature | What it is | Where | More |
|---|---|---|---|
| SSR builds | `wingfold build --ssr` makes functions that return HTML; `context()` collects the CSS | SSR | [Server Rendering](/docs/server-rendering) |
| Hydration | the server's HTML is taken over, not rebuilt; on a mismatch, one warning and a fresh render | SSR | [Rendering & Hydration](/docs/rendering) |
| Automatic server rendering | the `load`s of the page and its layouts run on the server; HTML and data come together | Kit | [Rendering & Hydration](/docs/rendering) |
| Streaming | Promises returned by `load` are sent later, as each settles | Kit | [Streaming](/docs/streaming) |
| Browser-only components | a component with `<script ssr="client">` is left empty by the server and drawn by the browser (the same with `wingfold build --ssr`, Kit and the Rust server) | All | [Rendering & Hydration](/docs/rendering) |

## Data, APIs and forms (Kit)

| Feature | What it is | More |
|---|---|---|
| Loading data | `load` in `+page.ts` and `+layout.ts`, on the server: databases and secrets directly | [Kit Overview](/docs/kit) |
| APIs | `GET`, `POST` and the rest in `+server.ts` | [Kit Overview](/docs/kit) |
| Typed client | `app/$api.ts` is generated from the APIs: typed functions to call them | [Typed Client](/docs/typed-client) |
| Form actions | `actions` in `+page.ts`; work without JS too | [Form Actions](/docs/form-actions) |
| Validation | the shape of input with `v` or a Standard Schema library | [Validation](/docs/validation) |
| Hooks and middleware | `app/hooks.ts` and `+middleware.ts` per folder | [Hooks & Middleware](/docs/middleware) |
| Cookies and headers | read and written from `load`, APIs and actions | [Cookies & Headers](/docs/cookies-headers) |
| Sessions and auth | `session()` keeps the signed-in user's data in a cookie | [Sessions & Auth](/docs/sessions) |
| Environment variables | listed in `wf.json`, typed on the server and in the browser | [Environment Variables](/docs/env) |
| Commands and schedules | work in `app/commands` runs by hand or at set times, with typed and checked arguments; on your own server and Cloudflare Workers (experimental on Vercel and Netlify) | [Commands & Schedules](/docs/commands) |
| i18n | messages per language and typed `t()`, `href()`, `n()`, `d()` | [i18n](/docs/i18n) |
| WebSocket | a `+socket.ts` accepts connections on its path | [WebSocket](/docs/websocket) |
| OpenAPI | OpenAPI 3.1 and a page to try it, from the endpoints' schemas | [OpenAPI](/docs/openapi) |
| Additions to `<head>` | external scripts and JSON-LD per page | [Scripts & JSON-LD](/docs/head) |
| Databases | not tied to one: SQLite, PostgreSQL, MySQL and others through their npm drivers; templates for SQLite, PostgreSQL and MySQL with Drizzle or Prisma (`wingfold create --db … --orm …`); SQLx for Rust | [Databases](/docs/database) |
| Testing | `wingfold test` runs the tests of components, pages and APIs together, and `cargo test` with a Rust server | [Testing](/docs/testing) |

## Performance (Kit)

| Feature | What it is | More |
|---|---|---|
| Prerendering | pages written to files at build time, in every language | [Prerendering](/docs/prerendering) |
| Page caching | pages that cannot be prerendered, served from memory for a while | [Page Caching](/docs/page-caching) |
| CSS optimization | unused rules removed, split per page, what a page needs inlined in `<head>` | [Assets, CSS & Images](/docs/assets) |
| Image optimization | WebP and AVIF in several widths | [Assets, CSS & Images](/docs/assets) |
| Compression and long caching | minify, brotli, gzip, hashed file names | [Assets, CSS & Images](/docs/assets) |
| Early Hints | the browser starts fetching JS and WASM while `load` runs | [Early Hints](/docs/early-hints) |

## Security (Kit)

| Feature | What it is | More |
|---|---|---|
| CSRF protection | on from the start | [Security](/docs/security) |
| Common middleware | the usual protections, built in | [Security](/docs/security) |
| Server-only code | `.server.ts` cannot be imported by browser code (the build stops) | [Project Structure](/docs/project-structure) |

## Runtimes and deployment (Kit)

| Feature | What it is | More |
|---|---|---|
| Four runtimes | Bun, Node.js, Deno and Cloudflare Workers, each with its own adapter | [Runtimes](/docs/runtimes) |
| Where to deploy | Vercel and Netlify (`--adapter`), and anywhere that runs a Node server (Leapcell, Render…) | [Deploying](/docs/deploying) |
| Rust server | `load`, APIs and server rendering written in Rust; the browser side is the same | [Rust Server](/docs/rust-server) |
| Pages in TypeScript, API in Rust | `"proxy"` in `app/wf.json` sends the API to a Rust server; `api_client` shares its typed client | [Rust Server](/docs/rust-server) |

## Development tools

| Feature | What it is | Where | More |
|---|---|---|---|
| Debug panel | the logo button at the bottom right: the component tree (with elements and text), props, `$state` (editable), `$derived`, updates, "Pick on page"; values kept by static JS and WASM too | All (`--dev`); Page with the SPA router, server data and Server with Kit | [Dev Server & DevTools](/docs/dev-server) |
| Browser extension | the same panel in the developer tools, working with the Elements panel | All (`--dev`) | [Dev Server & DevTools](/docs/dev-server) |
| Dev server | rebuilds on save and swaps components keeping their state (HMR); the server timeline | Kit | [Dev Server & DevTools](/docs/dev-server) |
| Type checking | `wingfold check --types` checks `.wf` with the project's TypeScript, errors at `.wf` positions | All | [Type Checking](/docs/type-checking) |
| Editors | a language server and a VS Code extension (diagnostics, completion, hover, go to definition, rename, formatting) | All | [Editor Support](/docs/editor-support) |
| Formatting | `wingfold fmt` tidies the markup | All | [Editor Support](/docs/editor-support) |
| Diagnostic codes | errors and warnings with codes and fixes; `--json` for tools | All | [Error Reference](/docs/errors) |

## Migration and AI

| Feature | What it is | More |
|---|---|---|
| Coming from Svelte | what is the same, what differs, and how to rewrite it | [Coming from Svelte](/docs/from-svelte) |
| Converting Vue and React | `wingfold convert` rewrites `.vue`, `.jsx` and `.tsx` as `.wf` | [Coming from Vue & React](/docs/migration) |
| For AI assistants | `llms.txt`, `llms-full.txt` and an agent skill | [AI Assistants](/docs/ai) |
| Comparison | the same app built with other frameworks | [Comparison](/docs/comparison) |
