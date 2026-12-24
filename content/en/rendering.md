---
description: Pages are rendered on the server by joining strings, and hydrated in the browser without recreating elements.
---

## Server rendering

- Each `.wf` is compiled once more for the server, into **a function that only concatenates HTML strings**. Nothing imitates the DOM. Parts that never change are merged into one string literal at compile time, and only expressions are escaped at run time
- The script runs once (`$state` and `$derived` are plain boxes). Events are not written out
- Scoped CSS class names and whitespace handling are the same as in the client build, so the HTML is the same. Only the CSS of the components used goes into `<style>`
- The page data is embedded in `<script type="application/json">` (`<` escaped), and the client reads it to hydrate the page (below)

## Hydration

On the first view, the client **uses the server's HTML as it is** and connects only events and state (elements are not recreated).

- The server's output is exactly the nodes of the client's template, plus markers only where the client inserts content before a `<!>`:
    - inserted text: `<!--t-->value<!---->` (the markers keep it from merging with the static text around it)
    - `{#if}`, components and `{@render}`: `<!--[-->…<!--]--><!---->`
    - `{#each}`: wrapped in `<!--[-->…<!--]-->` as a whole, and each row in `<!--[-->row<!--]-->` too
    - no markers when an element's only child is `{expression}` (the client writes its textContent directly)
- Instead of cloning the template, the client walks the template and the existing DOM side by side and pairs each template node with an existing node. Node paths written against template positions (`$.at`) point to existing nodes through this map. Each block takes over its own `[ … ]` range and uses those markers as its ends
- Works with all three engines (JS with run-time tracking, static JS, WASM); the engines' text and lists use the same mechanism
- **On a mismatch, the server's HTML is discarded and the client renders from scratch** (with one warning), so a mismatch never breaks the view
- The markers add a little HTML (a 20-row list page: 2,794 → 3,191 bytes; they repeat, so compression removes almost all of it). Server speed is unchanged
- A 2,000-row list in jsdom: hydration 31 ms, clearing and rendering again 762 ms (jsdom is especially slow at creating DOM, so the difference in browsers is smaller)

`wingfold build --ssr` builds components for server rendering on their own.
