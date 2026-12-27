---
description: wingfold kit dev rebuilds on save and reloads the page. The server timeline, the debug panel and Wingfold DevTools show what is going on.
---

```sh
wingfold kit dev app --port 3000      # runs on Node (--runtime bun / deno too)
```

- Watches the app folder; on save it rebuilds (about 0.15 s for the sample), restarts the server, and **updates open pages in place (HMR)**
- When the build fails, the error appears in the terminal and over the page, and **the last good build keeps running** (fix and save: the error goes away and it switches over)
- Development builds are not minified, precompressed or hashed, and CSS is not inlined. Updates travel through an event stream (`EventSource`) from the CLI to `runtime/hmr.js`
- Development builds are written alternately to `.wf/dev-0` and `.wf/dev-1` in the project (so the npm packages the server imports are found in the project's `node_modules`)
- Stopping `wingfold` stops the app server it started: Ctrl+C, `kill` (SIGTERM), closing the terminal (SIGHUP), and on Linux even `kill -9` (the server is started with `PR_SET_PDEATHSIG`). The same with the Rust server

What changed decides how the page updates:

| Changed | On the page |
|---|---|
| a component (`.wf`) | only that component is swapped for the new code, everywhere it is placed. **Other components, their state and values being typed into forms stay** |
| a component's `$state` | the swapped component keeps its `$state` values (when the names and order are the same; otherwise only that component's state starts over). Components inside keep theirs too |
| CSS | only the stylesheets are reloaded |
| the server (`load`, endpoints, `hooks.ts`, `*.server.ts`) | only the page's data is fetched again and the view updated in place (components are not recreated) |
| anything else (browser `.ts`, adding or removing routes, `app/static`) | the page reloads (the terminal names the file that caused it) |

- Components compiled to WebAssembly start their state over when swapped
- Production builds get nothing extra (the runtime has only the hooks for swapping and the debug panel, about 260 bytes after brotli; they stay `null` and do nothing when unused)

## The server timeline (`Server-Timing`)

The `wingfold kit dev` server records where each request's time went and also returns it in the standard `Server-Timing` header (shown under "Timing" in the browser's Network panel).

```
server-timing: hooks;dur=0.49, middleware-1;dur=0.41, load-layout-1;dur=0.01, load-page;dur=0.04, render;dur=0.2, total;dur=0.52
```

- The last 200 records stay in the server. The "Server" tab of the debug panel and of the extension reads them from `GET /__wf_dev/timeline?since=<id>` (once a second, only while the tab is open)
- Production builds record nothing (no header and no `/__wf_dev/timeline`; `app.dev` on TypeScript and `App::dev` on Rust decide it)

## The debug panel

Pages opened with `wingfold kit dev` get a button with the Wingfold logo at the bottom right (Alt+Shift+D toggles it too). Components built with `wingfold build --dev` get it too, with the Components and Updates tabs, Page with the SPA router, and no Server tab ([Debug panel and DevTools](/docs/setup#debug-panel-and-devtools)). No browser extension is needed. The panel lives in a Shadow DOM, so it does not mix with the app's CSS. Production builds do not include it (`runtime/devtools.js` exists only in development builds).

- **Components**: the components on the page as a tree (`<+layout>` → `<+page>` → `<Counter>`, with which file each comes from). Pick one to see its props, `$state` and `$derived`
  - `$state` can be changed in place: enter a JSON value and press Enter (strings in `"…"`), and the page changes at once
  - Components running on static JS or WebAssembly keep their values in the engine: those `$state`s and `$derived`s are shown, can be changed the same way, and their changes appear in Updates
  - The tree shows the elements and text each component renders too (`<main>` → `<+page>` → `<h1>Users</h1>`). Elements that hold components start open; the others open with ▸. "DOM" off shows the components alone
  - Hovering a row outlines that component or element on the page. Press "Pick on page", then click anything: the element itself is picked, the tree opens down to it, and the detail shows its attributes, size and text above its component's props and state
  - The panel resizes by dragging its left edge, top edge or top-left corner (double-click: back to the default size); the size is kept. When it is wide, the tree and the detail sit side by side
  - The label next to a component is the engine it runs on: `JS` (dependencies tracked at run time), `static JS` or `Wasm`. The detail says why, like `auto → Wasm (sorts an array)` ([Choosing the Output](/docs/choosing-output))
  - `×N` next to a component is how many times its view updated
- **Updates**: every change of a `$state`: which component, which name, which value. With "Flash updates" on, updated components flash on the page (to find places that redraw too often)
- **Page**: what the server gave the current page (`params`, `data`, `layoutData`, `form`, `error`, `title`, `locale`), and a log of the pages shown (first load, link navigation, back / forward, form submission, reload after a server change) with the time each took
- **Server**: the requests the server received (pages, data, actions, APIs). Click a row for a bar chart of where the milliseconds went
  - Shown: `app/hooks.ts`, each `+middleware.ts`, each `load` (with its file), actions, endpoint handlers, rendering (HTML) or making data (JSON), page caching (`miss`, `hit`, `stale`), streamed values (when each was sent)
  - The same with the TypeScript and the Rust server (with Rust, the names are `app/hooks.rs`, `+middleware.rs`, `+page.rs`)

The same is available from the console: `__wf_devtools.instances()`, `__wf_devtools.at(element)` (the element's component), `__wf_devtools.select(id)`, `__wf_devtools.page()`, `__wf_devtools.updates()`, `__wf_devtools.visits()`. It works the same for apps with a Rust server (the browser side is shared).

## The browser extension (Wingfold DevTools)

The same panel can appear inside the browser's developer tools (Chrome and Edge).

To install: search for "Wingfold DevTools" in the [Chrome Web Store](https://chromewebstore.google.com/) and choose "Add to Chrome". Edge installs it from the same store (allow extensions from other stores when Edge asks). Then open the developer tools on a page from `wingfold kit dev` or `wingfold build --dev`: a "Wingfold" tab appears.

Besides what the in-page panel does (the Components, Updates and Page tabs, changing `$state`, outlines, "Pick on page", "Flash updates"), it works with the Elements panel:

- Selecting an element in the Elements panel picks its component in the Wingfold panel too
- "Show in Elements" selects the component's element in the Elements panel
- A "Wingfold" pane in the Elements panel's sidebar shows the selected element's component

The extension injects nothing into the page; it reads `window.__wf_devtools` with `chrome.devtools.inspectedWindow.eval`.

Not there yet:

- A view per `{#each}` row
- Server records are lost when the server restarts (`wingfold kit dev` restarts it when files change)
