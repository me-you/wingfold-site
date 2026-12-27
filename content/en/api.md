---
description: A quick reference of the runes, the runtime, the SPA router, Kit's functions and what route files export, with links to the full pages.
---

## Writing `.wf`

| Syntax | What it does | More |
|---|---|---|
| `$state(v)`, `$state<i32>(0)` | a reactive value; a type annotation picks the number type (default `f64`) | [Runes](/docs/runes#state) |
| `$derived(expression)` | a value computed from others | [Runes](/docs/runes#derived) |
| `$derived.heavy(expression)` | a derived value computed in a Web Worker (`undefined` until the first result) | [Runes](/docs/runes#derivedheavy) |
| `$effect(() => { …; return cleanup })` | runs again whenever what it read changes | [Runes](/docs/runes#effect) |
| `let { a, b = 1 }: {…} = $props()` | props | [Runes](/docs/runes#props) |
| `$context.set(key, v)`, `$context.get<T>(key)` | values for descendants | [Runes](/docs/runes#context) |
| `{#if}`, `{:else if}`, `{:else}` | conditions | [Blocks](/docs/blocks#if) |
| `{#each list as item, i (key)}`, `{:else}` | lists | [Blocks](/docs/blocks#each) |
| `{#await p}`, `{:then v}`, `{:catch e}` | Promises | [Blocks](/docs/blocks#await) |
| `{#snippet name(args)}`, `{@render name(args)}` | reusable markup, `children` | [Blocks](/docs/blocks#snippet-and-render) |
| `bind:value`, `bind:checked`, `bind:this` | two-way bindings with elements | [Template Syntax](/docs/template-syntax#bind) |
| `class:name={cond}`, `onclick={f}` | class toggles, events | [Template Syntax](/docs/template-syntax#class-toggles) |
| `<script host>` | code that always runs in JS | [Components](/docs/components) |
| `<script lang="ts" ssr="client">` | a component the server leaves empty (Kit) | [Rendering & Hydration](/docs/rendering) |
| `<style>`, `:global()` | scoped CSS | [Components](/docs/components) |

## `@wingfold/runtime`

Parameters, return values and examples for each: [Runtime Functions](/docs/runtime).

| Function | What it does |
|---|---|
| `mount(Comp, target, props?)` | adds the component at the end of `target`; returns `{ destroy() }` |
| `mount_props(Comp, target, getters)` | each prop as a function (it follows the signals it reads) |
| `hydrate(Comp, target, props?)`, `hydrate_props(…)` | takes over server HTML (`<!--[-->…<!--]-->`) |
| `state(v)`, `get(s)`, `set(s, v)` | a signal: make, read, write |
| `effect(fn)` | runs again when a signal it read changes; works outside components too |
| `untrack(fn)` | reads without depending |
| `flush()` | applies pending updates now |

More in [Using from JavaScript](/docs/using-from-js).

| Module | What is in it | More |
|---|---|---|
| `@wingfold/runtime/server` | `context()` (CSS through `r.styles()`); used by `--ssr` output | [Server Rendering](/docs/server-rendering) |
| `@wingfold/runtime/spa` | `createRouter`, `lazy`, `route()`, `isActive()`, `navigate()` | [SPA Router](/docs/spa-router) |
| `@wingfold/runtime/router` | Kit's router: `navigate(href)`, `refresh()` | [Layouts & Navigation](/docs/routing) |
| `@wingfold/runtime/react`, `/vue` | `react(el, Comp, props)`, `vue(el, Comp, props)`: React and Vue components inside | [Using npm Libraries](/docs/npm-libraries) |
| `@wingfold/runtime/table` | TanStack Table (headless) | [Using npm Libraries](/docs/npm-libraries) |
| `@wingfold/runtime/dev` | used by `wingfold build --dev` output (the debug panel) | [Setup](/docs/setup) |

## SPA router

```ts
createRouter({ routes, layout?, notFound?, error?, base?, mode?: "history" | "hash", title? })
  → { mount(target), navigate(href, { replace? }), ready, destroy() }
```

| Route field | What it does |
|---|---|
| `path` | `/users/:id`, `:slug?`, `*rest`, `""` |
| `component` | a component or `lazy(() => import(…))` |
| `children` | nested routes (`component` becomes their layout) |
| `load(ctx)` | data; `ctx` is `{ params, query, url, signal }` |
| `redirect` | a string or `(ctx) => string` |
| `title` | a string or `({ params, query, data }) => string` |

Props of each level: `params`, `query`, `data`, `children` (layouts), `path` (`notFound`), `error` (`error`).

## Kit: route files

| File | Exports |
|---|---|
| `+page.ts` | `load(ctx)`, `actions`, `title()`, `meta()`, `links()`, `scripts()`, `jsonld()`, `prerender`, `entries()`, `cache` |
| `+layout.ts` | `load(ctx)`, `title()`, `meta()`, `links()`, `scripts()`, `jsonld()`, `cache` |
| `+page.wf`, `+layout.wf` | props: `data`, `params`, `form`, `error` (pages), `children` (layouts) |
| `+server.ts` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`… (`(ctx) => value`), or `endpoint()` |
| `+middleware.ts`, `app/hooks.ts` | `handle(ctx, next)` |
| `+socket.ts` | `socket({…}, handlers)` |
| `+error.wf` | props: `error` (`{ status, message }`) |

More in [Kit Overview](/docs/kit) and [Project Structure](/docs/project-structure).

## Kit: `ctx`

| Field | What it is |
|---|---|
| `method`, `path`, `params`, `query` | the request (`query` is a `URLSearchParams`) |
| `locale` | the language, with i18n |
| `header(name)`, `text()`, `json()`, `form()` | headers and body |
| `request` | the platform's `Request` |
| `cookies` | `get`, `getAll`, `set(name, value, opts)`, `delete` |
| `setHeaders({…})` | response headers |
| `locals` | values hooks set (`ctx.locals.user`…) |
| `ip` | the client's address |

## Kit: `@wingfold/kit`

| Function | What it does | More |
|---|---|---|
| `error(status, message?)` | fails the request (`+error.wf` shows) | [Errors & Redirects](/docs/errors-redirects) |
| `redirect(status, location)` | redirects | [Errors & Redirects](/docs/errors-redirects) |
| `fail(status, data)` | a failed form action (the page gets it as `form`) | [Form Actions](/docs/form-actions) |
| `v.string()`, `v.number()`, `v.int()`, `v.boolean()`, `v.enum()`, `v.literal()`, `v.array()`, `v.object()`, `v.file()`, `v.custom()` | the shape of input | [Validation](/docs/validation) |
| `validate(schema, value)` | validation with any Standard Schema | [Validation](/docs/validation) |
| `endpoint(spec, fn)`, `action(spec, fn)`, `derive(fn)` | APIs and actions with validation and middleware | [Validation](/docs/validation) |
| `sequence(...handles)` | hooks one after another | [Hooks & Middleware](/docs/middleware) |
| `cors()`, `rateLimit()`, `csrf()`, `securityHeaders()`, `logger()`, `bodyLimit()` | built-in middleware | [Security](/docs/security) |
| `session({ secret, … })` | sessions (`.required()`, `.read(ctx)`) | [Sessions & Auth](/docs/sessions) |
| `hashPassword()`, `verifyPassword()` | password hashing | [Sessions & Auth](/docs/sessions) |
| `socket()`, `publish(topic, value)`, `subscribers(topic)` | WebSocket | [WebSocket](/docs/websocket) |
| `command(shape, fn)` | a command with checked arguments | [Commands & Schedules](/docs/commands) |
| `invalidate(path?)` | drops cached pages | [Page Caching](/docs/page-caching) |

## Kit: generated files

| File | What is in it | More |
|---|---|---|
| `app/$env.ts`, `app/$env.server.ts` | typed environment variables (`env`) | [Environment Variables](/docs/env) |
| `app/$i18n.ts` | `t()`, `href()`, `n()`, `d()` | [i18n](/docs/i18n) |
| `app/$api.ts` | the typed API client | [Typed Client](/docs/typed-client) |

## Kit: `@wingfold/kit/test`

`testApp()` returns `get`, `post`, `put`, `patch`, `delete`, `fetch`, `page(path)`, `form(path, fields)`, `run(name, args)`, `ctx()` and `render(src, props)` (draws a component; then `click`, `type`, `fire`, `tick`). More in [Testing](/docs/testing).

## Commands

`wingfold build`, `check`, `fmt`, `convert`, `kit dev`, `kit build`, `kit run` and `create`: see [CLI](/docs/cli).
