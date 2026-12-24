---
description: A router for single-page apps that runs in the browser: routes written in code, params, nested layouts, data loading, lazy pages and history, for components built with wingfold build.
---

Wingfold has two ways to move between pages:

| | SPA router (`@wingfold/runtime/spa`) | Kit's router |
|---|---|---|
| Routes | written in code | files in `app/routes/` |
| Where pages are made | in the browser | on the server first (HTML), then the browser takes over |
| Data | `load` runs in the browser | `load` runs on the server |
| Server | anything that returns `index.html` (static hosting is enough) | Kit's server (Bun, Node.js, Deno, Workers) |
| Build | `wingfold build` and your bundler | `wingfold kit build` |

This page is about the SPA router. For Kit's, see [Layouts & Navigation](/docs/routing).

## Routes

```js
// src/main.js
import { createRouter, lazy } from "@wingfold/runtime/spa";
import Layout from "../dist-wf/Layout.js";
import Home from "../dist-wf/Home.js";
import NotFound from "../dist-wf/NotFound.js";

createRouter({
  layout: Layout,
  title: "My app",
  routes: [
    { path: "/", component: Home, title: "Home" },
    {
      path: "/users/:id",
      component: lazy(() => import("../dist-wf/User.js")),
      load: ({ params, signal }) => fetch(`/api/users/${params.id}`, { signal }).then((r) => r.json()),
      title: ({ data }) => data.name,
    },
    { path: "/old-home", redirect: "/" },
  ],
  notFound: NotFound,
}).mount(document.getElementById("app"));
```

| Path | Matches | `params` |
|---|---|---|
| `/users` | `/users` | `{}` |
| `/users/:id` | `/users/42` | `{ id: "42" }` |
| `/posts/:year/:slug?` | `/posts/2026` and `/posts/2026/hello` | `{ year, slug }` (`slug` missing when absent) |
| `/files/*rest` | `/files/a/b.txt` | `{ rest: "a/b.txt" }` |

- When several routes match, the more specific wins: fixed segments before `:param`, `:param` before `:optional?`, those before `*rest`. The order you write them in does not matter
- `component` is a component or `lazy(() => import(…))`. A lazy page is loaded the first time it is shown (with Vite and other bundlers, it becomes its own file)
- `load(ctx)` returns the page's data (or a Promise of it); it arrives as the prop `data`. `ctx` has `params`, `query`, `url` and `signal` (aborted when the user moves on before it finishes)
- `title` is a string or a function of `{ params, query, data }`; the innermost route with one wins, otherwise `title` of the router
- `redirect` sends the user elsewhere; the redirecting path never shows

## Layouts and nested routes

The router's `layout` wraps every page. A route with `children` wraps its children the same way:

```js
{
  path: "/settings",
  component: SettingsLayout,          // renders {@render children()}
  load: () => fetchAccount(),
  children: [
    { path: "", component: Profile },          // /settings
    { path: "billing", component: Billing },   // /settings/billing
  ],
}
```

```wf
<!-- src/SettingsLayout.wf -->
<script lang="ts">
  let { children, data }: { children: Snippet; data: { name: string } } = $props()
</script>

<h1>Settings for {data.name}</h1>
<nav><a href="/settings">Profile</a> <a href="/settings/billing">Billing</a></nav>
{@render children()}
```

- **Levels both pages share stay.** Moving from `/settings` to `/settings/billing`, the app layout and `SettingsLayout` keep their DOM and `$state`; only the inner part changes. Between two pages of the same component (`/users/1` → `/users/2`), the page stays too and gets new `params` and `data`
- A level without `component` only groups its children under a path
- The `load`s of all levels run in parallel

## What each level receives

| Prop | |
|---|---|
| `params` | the path's parameters |
| `query` | the query string as an object (`?tab=posts` → `{ tab: "posts" }`) |
| `data` | what this level's `load` returned |
| `children` | layouts: the next level, for `{@render children()}` |
| `path` | the `notFound` component: the path that matched nothing |
| `error` | the `error` component: what a `load` threw |

## Links and navigation

- Ordinary `<a href="/users/1">` links inside the app are followed without reloading the page. Links to other sites, `target="_blank"`, `download`, `rel="external"` and `data-wf-reload` load normally, and so do clicks with Ctrl, ⌘ or Shift
- Back and forward work, and restore the scroll position. A new page starts at the top, or at its `#fragment`
- From code: `navigate("/users/2")`, or `navigate("/login", { replace: true })` without a new history entry

```wf
<script lang="ts">
  import { isActive, navigate, route } from "@wingfold/runtime/spa"
</script>

<a href="/" class:active={isActive("/", true)}>Home</a>
<a href="/users" class:active={isActive("/users")}>Users</a>
<p>You are at {route().path}</p>
<button onclick={() => navigate("/")}>Home</button>
```

- `route()` returns `{ path, params, query, hash, pattern }` and updates on every navigation (inside a component or `$derived` it is reactive)
- `isActive(href)` is true on that path and below it (`/users/1` for `/users`); `isActive(href, true)` only on the path itself

## Options

| Option | |
|---|---|
| `routes` | the routes |
| `layout` | around every page |
| `notFound` | shown inside the layout when nothing matches |
| `error` | shown instead of the page when a `load` throws (without it, the error goes to the console and the page does not change) |
| `base` | the app lives under a path (`"/app"`); links outside it load normally |
| `mode` | `"history"` (default: real paths) or `"hash"` (`/#/users/1`; write links as `href="#/users/1"`) |
| `title` | `document.title` for routes without one |

`createRouter(…)` returns `{ mount(target), navigate(href, opts), ready, destroy() }`. `ready` resolves once the first page is shown.

## The server

With `mode: "history"`, every path of the app must return the same `index.html` (the browser asks the server for `/users/1` when the page is reloaded):

- Vite's dev server and `vite preview` already do this
- Static hosting: a rewrite of every path to `/index.html` (Netlify `_redirects`: `/* /index.html 200`; Vercel `rewrites`; Cloudflare Pages does it for SPAs)
- Your own server: return `index.html` for paths that are not files

`mode: "hash"` needs nothing from the server.

## With the debug panel

Built with `wingfold build --dev`, the [debug panel and the DevTools extension](/docs/setup#debug-panel-and-devtools) get a Page tab for the router: the route that matched, its `params`, `query`, `data` and title, and each page shown (first load, navigation, back / forward) with the time it took.

## Without a router (for tests)

To show a component that uses `route()` or `isActive()` on its own, set the route with `@wingfold/runtime/spa/testing`.

```js
import { setRoute, peekRoute } from "@wingfold/runtime/spa/testing";

setRoute({ path: "/users/7", params: { id: "7" }, pattern: "/users/:id" });
mount(NavLink, target, { href: "/users/7", label: "User 7" });
```

- What you leave out is empty. `setRoute` throws while a router is mounted
- `peekRoute()` reads the current route without tracking it

## When to use Kit's router instead

Kit's router renders each page on the server first (faster first paint, content for search engines), runs `load` on the server (close to the database, secrets stay there), and adds form actions, streaming, prerendering and page caching. The components are the same, so an app can move from one to the other without rewriting them.
