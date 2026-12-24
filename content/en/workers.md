---
description: Two ways to move heavy computation off the main thread into a Web Worker ($derived.heavy and <script worker>).
---

Heavy computation on the main thread freezes input and animations while it runs. Wingfold has two ways to move computation into a Web Worker (another thread). With both, DOM updates stay on the main thread, and where a Worker can't be used, the main thread computes the same result.

Choosing the engine (static JS, WebAssembly, dynamic JS) and choosing the thread that computes are separate mechanisms ([Choosing the Output](/docs/choosing-output)).

## Two ways

| | `$derived.heavy` | `<script lang="ts" worker>` |
|---|---|---|
| What moves | one derived value | the WASM part of a component (state, `$derived`, handlers compiled to WASM) |
| Where you write it | per expression | per component |
| Engines | works with static JS, WebAssembly and dynamic JS | needs computation that can run in WASM (the automatic choice then picks WASM) |
| Workers | one per component (module) | one per page, shared by every `worker` component |
| Before the value arrives | `undefined` until the first result | the first render is computed on the main thread, so nothing waits |
| No Worker available | computed on the main thread | runs on the main thread, as without `worker` |

To move out one heavy aggregation, use `$derived.heavy`; for a component where each update itself is heavy, such as sorting, use `<script worker>`.

## `$derived.heavy`

```ts
let stats = $derived.heavy(summarize(todos))   // undefined until the first result arrives

function summarize(list: Todo[]) {   // functions of the same file go to the worker with it
  return …
}
```

- It is written like `$derived`. The values the expression reads (`todos`) are read on the main thread and copied to the worker; these reads are its dependencies
- While later runs are going on, the value keeps the last result that arrived. When the inputs change during a run, the old result is not applied, and it runs once more afterwards with the latest values (at most one run per value is in the worker at a time)
- An expression goes to the worker when it uses only:
  - top-level functions of the same file (`<script>` and `<script host>`; in a `.wf.ts`, that module) and the functions they use
  - functions imported from the app's `.ts` / `.js` files (the worker loads those files itself)
  - built-ins (`Math`, `JSON`, `Array` and so on)
- An imported function should depend on its arguments only: the worker loads its file separately, so module variables the main thread changes are not seen there. Functions imported from `.wf` / `.wf.ts` files or npm packages don't go to the worker
- Anything else (other imports, the DOM, async, an expression that changes a value) is computed on the main thread and applied on the next task. `wingfold build` says why (for example `$derived.heavy on the main thread (stats: `load` is not a function declared in this file)`)
- An engine array (a `$state<T[]>` held by WASM) goes to the worker as its numbers; the worker builds the objects
- Server rendering computes it in place, like a plain `$derived`
- Copying takes time too: for a light expression over large inputs, `$derived` is faster
- The runtime of an app that doesn't use `$derived.heavy` is the same size (using it adds about 0.4 KB gzip)

In the template, also write what to show while it is `undefined`:

```wf
{stats?.count ?? "computing…"}
```

## `<script lang="ts" worker>`

```html
<script lang="ts" worker>
  interface P { id: i32; score: f64 }
  let ps = $state<P[]>([])
  function flip() { ps.sort((a, b) => a.score - b.score) }
</script>
```

- Apart from `worker`, nothing about how it is written changes. The WASM part of the component runs in a Worker
- The first render is computed on the main thread (no wait for the Worker). On the first update after it, the calls so far are replayed in the Worker and the instance moves there
- The WASM module is compiled once on the main thread and handed to the Worker. Messages go through postMessage: no COOP / COEP headers needed
- Arrays send only the rows that changed (the whole array when more than an eighth changed). Arrays the JS side never reads aren't sent
- For a component with heavy computation and no `worker`, `wingfold build` prints a hint
- In tests, `worker_settled()` waits until every change sent to the Worker has been applied

Main-thread time per operation (Chrome, 20,000 rows; the measurement in the repository's guide):

| Component | without `worker` | with `worker` |
|---|---|---|
| Sort (sorting) | 0.85–0.92 ms | 0.08–0.14 ms |
| List (one row changed) | 0.23–0.26 ms | 0.13–0.14 ms |
| Cell (a small component) | 0.07–0.09 ms | 0.03–0.17 ms (within the measurement noise) |

Small components gain nothing (updates show one round trip later). Use it only where one update takes long.

## What stays on the main thread

- The template, `{#if}` / `{#each}`, and DOM updates
- JS `$effect`s, `<script host>`, and functions and handlers that stay in JS (`preventDefault` and the like work as usual)
- With `<script worker>`, the main thread keeps a copy of the WASM values and JS reads the copy. A value written from JS goes into the copy at once; values computed in the Worker show when its answer arrives (one round trip, tens of microseconds)

## When a Worker can't be used

With no Worker, a Content-Security-Policy that allows no workers, a value that can't be copied, or a failed load or an error in the Worker, the main thread computes instead. The result is the same.

## Content-Security-Policy and `--worker-files`

| | `$derived.heavy` | `<script worker>` |
|---|---|---|
| Kit | from `<Name>.heavy.js`, written next to the component | from `worker.js`, written next to the runtime |
| `wingfold build` | from a blob (needs `worker-src blob:`) | from a blob |
| `wingfold build --worker-files` | writes `<Name>.heavy.js` and uses it | uses `worker.js` (put `worker.js` and `worker-main.js` next to the runtime) |

Kit and `--worker-files` work with a Content-Security-Policy of `worker-src 'self'` alone.

## Limits and WF406

- `<script worker>` on a component with nothing that can run in WASM is a build error ([WF406](/docs/errors#wf406)). Arrays without an `interface` for their elements (like `$state([5, 3, 9])`) do not become WASM, so even a component that only sorts gets this error; declare them like `$state<Item[]>(...)` ([WASM Output](/docs/wasm-output))
- With `<script worker>`, a function that stays in JS, writes a WASM value and then reads a WASM `$derived` is a build error too (WF406): it would read the old value without waiting for the Worker. Move the work into a function of `<script>` that becomes WASM, or read the value in a `$effect`
- Development builds (with the debug panel) send back the arrays JS doesn't read too, so the panel shows current values
- In the Playground preview, both `$derived.heavy` and `<script worker>` run in workers made from blobs (as with `wingfold build` without `--worker-files`)
