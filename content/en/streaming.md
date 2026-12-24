---
description: Promises in the data load returns are sent as they settle, so the page appears before slow data arrives.
---

**Promises in the data `load` returns are not awaited** before the page is sent (nested ones too, such as `{ author: { followers: promise } }`). `{#await}` in the page renders its pending part, and each value is sent as it settles, as the continuation of the same response.

```ts
export function load(ctx: Ctx) {
  return {
    now: "the part that comes first",
    posts: db.posts(),        // a Promise: sent without waiting
  };
}
```

```html
{#await data.posts}
  <p>Loading…</p>
{:then posts}
  {#each posts as p (p.id)}<li>{p.title}</li>{/each}
{:catch e}
  <p>{e.message}</p>
{/await}
```

- **The first page**: the page's HTML (with the pending parts) is sent first, and each value is written as `<script>__wf.s(id, ok, value)</script>` in the continuation of the same response as it settles. In the page data, a Promise becomes the marker `{"__wf_p": id}`
- **The client starts before the response ends**: hydration begins without waiting for the whole page, so buttons and inputs already on screen work while slow data is still coming, and `{#await}` switches as values arrive. How: the start script is a plain script that uses dynamic import, not a module script (module scripts wait until the document has been read)
- **What the user does before the client has started is not lost**: clicks, typing, ticked boxes, chosen options, Enter and submits are kept by a small script in the page's `<head>` and given to the components, in order, once the page has started. Nothing to write for it
    - What was typed stays in the field, and `bind:value` / `bind:checked` take it
    - The browser does its own part right away (a box is ticked, a link is followed); only your handlers run later. They get an `Event` with the original's fields (`key`, `clientX`, …), and its `preventDefault()` no longer changes what the browser did
    - A form with `action` or `method` goes to the server at once, as it does without JavaScript. Other forms wait for the page to start and are then submitted (to `onsubmit`); if the JavaScript cannot load, the browser submits them
    - Kept: `click`, `input`, `change`, `submit` and `keydown` of Enter. Not kept: hovering, scrolling, dragging and other keys
- **Navigation**: data-only requests get NDJSON (the first line is the page data, then `{"p": id, "ok": ok, "v": value}` lines). The router shows the page from the first line and applies the rest as it arrives
- A rejected Promise reaches `{:catch}` as an `Error` with its message
- `redirect()` and `error()` still work: the status is fixed when `load` returns, and only Promise values are sent later
- Pages that return no Promise are sent in one go
- Nested Promises are found while the data is turned into JSON (`Promise.prototype.toJSON` is set only meanwhile and numbers each Promise it meets). The data is not walked separately, so pages without Promises pay **about 1 µs** more (turning 20 items into JSON: 1.8 → 3.0 µs)
- Works on all four runtimes (`res.write` on Node, `ReadableStream` on Bun, Deno and Workers)
