---
description: What changed in each version of Wingfold, and what is planned.
---

## 0.2.0

- **[Commands and schedules](/docs/commands)**: work written in `app/commands` runs without the server, with typed and checked arguments, and at set times with a `schedule`. For your own server and Cloudflare Workers; experimental on Vercel and Netlify (not tried on real deployments yet). Works with a Rust server too
- `wingfold kit run` gives commands the bindings of Cloudflare Workers (KV, D1, …) with local data, when the project has Wrangler

**When you update**: `app/commands` is now only for commands. Other files there stop the build with an error: move them, or start their names with `_` (everything in the folder is server-only).

## 0.1.2

- Handlers of events that do not bubble (`onclose`, `oncancel`, `onload`, `onerror`, `onfocus`, `onblur`, `onscroll`, custom events and so on) are called; before, they never were
- `event.currentTarget` in a handler is the element the handler is written on, not `document`
- With `engine="wasm"`, an event a custom element sends as an `{#if}` or `{#each}` places it reaches its handler
- The debug panel and the DevTools extension show [the engine of each component and why](/docs/dev-server), and count the updates of WebAssembly and static JS components
- In development, you are told when [WebAssembly was picked for an array too small to benefit](/docs/choosing-output)
- The VS Code extension no longer colors the `>` of comparisons and arrow functions as an unmatched bracket

## 0.1.1

- **`wingfold check --types`** writes the generated files of a Kit app (`$api.ts`, `$env.ts`, `$env.server.ts`, `$i18n.ts`), so a new or cloned app is type checked without a build. Public environment variables need no values for it
- `wingfold check --types` works from a folder inside the app (such as `app/routes`)
- `$api.ts` of an app with a WebSocket (`+socket.ts`) has no type errors with TypeScript 7
- `wingfold check --types` reports a mistake in `app/wf.json` or `app/i18n/*.json` as an error ([KIT](/docs/errors#kit))
- With a Rust server, a missing `$api.ts` or `$types` says to run `cargo build` once

## 0.1.0 (preview)

The first public version. APIs may change before 1.0.

- **Components**: `.wf` (`$state`, `$derived`, `$effect`, `$props`, `{#if}`, `{#each}`, `{#await}`, `{#snippet}`), scoped CSS, shared state in `.wf.ts`
- **Compiler**: no virtual DOM; static JS, WebAssembly or dynamic JS chosen per component, with the reason shown
- **Web Workers**: `$derived.heavy` (a derived value computed in a Worker) and `<script worker>` (a component's WASM part running in a Worker)
- **Four ways to use it**: components in your app, an SPA (`@wingfold/runtime/spa`), SSR on your own server (`wingfold build --ssr`), and full-stack Kit
- **Kit**: routes from files, `load` on the server, APIs, form actions, validation, sessions, i18n, WebSocket, prerendering, page caching, CSS and image optimization; Bun, Node.js, Deno, Cloudflare Workers, Vercel, Netlify
- **Rust server**: `load`, APIs and server rendering in Rust (component HTML identical to the TypeScript server, tables and date formatting included); or pages in TypeScript Kit with only the API in Rust (`"proxy"`)
- **Tools**: type checking (`wingfold check --types`), a language server and VS Code extension, `wingfold fmt`, `wingfold convert` (from Vue and React), the debug panel and browser extension (`--dev`, `kit dev`)
- **Templates**: `wingfold create` (no database, or SQLite, PostgreSQL or MySQL with Drizzle or Prisma; SQLx for Rust)
- **For AI**: `llms.txt`, `llms-full.txt` and an agent skill

Everything at a glance: [Features](/docs/features).

## Planned

Nothing is scheduled yet. Current limits are listed on [JS Output](/docs/js-output), [WASM Output](/docs/wasm-output) and [Limitations](/docs/limitations).
