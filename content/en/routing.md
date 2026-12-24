---
description: Layouts wrap the pages below their folder and stay in place between pages; the router moves without reloading the page.
---

This is Kit's router: routes are files, and each page is rendered on the server first. For a router that runs only in the browser, with routes written in code, see the [SPA Router](/docs/spa-router).

## Layouts

- A `+layout.wf` wraps every page under its folder. Each folder can have one, nesting from the outside in (`routes/users/+layout.wf` inside `routes/+layout.wf`, and the `/users/:id` page inside that)
- Each layout receives the result of its own `+layout.ts` `load` as `data`. The `load`s of the page and all layouts run together, and no Promise is made if all are sync
- **Shared layouts stay when moving between pages** (DOM and state). Moving from `/` to `/users/2`, the outer layout stays the same element and only its `data` updates, while the `users` layout and the page go inside. Between pages of the same component, such as `/users/2` to `/users/1`, the page stays too, and only `params` and `data` update
- How it works: a page is a stack of "layouts (outermost first) + the page". The server (Kit's core) and the client (the router) build it the same way at run time: each level receives `data`, `params` and `children`, and a layout's `{@render children()}` renders the next level
    - On the client, each level's `data`, `params` and `children` are signals, so navigation only "updates the values of shared levels, and replaces `children` of the parent of the first level that differs"
    - The server renders the same stack with markers for component insertion points, so the first page hydrates as it is

## Navigation (the client-side router)

- Links to pages inside the app move without reloading the whole page. Back and forward too
- Routes are matched with the same generated function as the server, sent to the client (`/_wf/routes.js`). The router is part of `@wingfold/runtime`; a build writes both as one file (`/_wf/runtime/index.js`), since every page needs them
- The next page's modules and its data are fetched at the same time. When neither the page nor its layouts have a `load`, the server is not asked
- Data is fetched from the same URL with `x-wf-data: 1`, and the server returns JSON (`data`, `params`, `layoutData`) instead of HTML
- Links to APIs and outside the app, clicks for a new tab or with modifier keys, and links with `download` or `rel="external"` are left to the browser. When fetching fails, the URL is loaded normally
- If a fast navigation is overtaken by a slow one, the page clicked last is shown
- To move from code, use `navigate(url)` from `import { navigate } from "@wingfold/runtime/router"` (Kit connects it to the router in the browser, and to a stand-in that throws on the server)
