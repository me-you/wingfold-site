---
description: Wingfold compared with other frameworks on apps built to the same spec.
---

The set in `compare/` builds apps with the same spec in each framework and measures them (2-core VM, Chrome 158, Node 22.23, Bun 1.4; the benchmark set and results are in `compare/`).

| | Wingfold | Main alternatives |
|---|---|---|
| server rendering throughput (a 30-item page, req/s) | **7,508** | SvelteKit 1,084 · Nuxt 345 · Next.js 162 |
| JS loaded on the home page (brotli) | **9.4 KB** | SvelteKit 32.8 · Nuxt 68.7 · Next.js 116.7 KB |
| time until the page is interactive (4× CPU slowdown) | **279 ms** | SvelteKit 415 · Nuxt 442 · Next.js 852 ms |
| API (Node, GET /json and POST /echo, req/s) | 109,264 · **87,125** | Hono 108,414 · 75,942, Elysia 106,594 · 59,542, Express 25,248 · 21,378 |
| UI JS (brotli) | **4.5 KB** | Svelte 14.6 · Solid 21.3 · Vue 23.2 · React 57.8 KB |
| time for UI updates (vanilla JS = 1.00, geometric mean of 9 operations; **lower is faster**) | **1.20** | Solid 1.26 · Svelte 1.40 · Vue 2.07 · React 2.20 |

- The geometric mean is sensitive to the ratio for "select a row" (0.1 ms with vanilla JS). Over the other 8 operations: Wingfold 1.12, Solid 1.13, Svelte 1.13
- Optimizations that came from these measurements: keyed lists keep their longest increasing run and move only the other rows (swapping two rows moves two), and a list replaced as a whole is emptied and filled in one step each; `rows[i].label = …` tells `{#each}` about that row only, `rows.splice(…)` about the order only; `selected === row.id` in `{#each}` rows is found at compile time, so a change of selection redraws only the two rows involved (Solid's `createSelector`, done automatically); rows of one element get no separator node
- The list component of this benchmark rewrites arrays from JS, so the automatic choice picks JS with run-time tracking. Forcing static JS or WASM gives about the same time (1.25 and 1.30).
- Measuring: the time runs until the DOM is updated, waiting for the click's microtasks and then forcing layout. Waiting for a 0 ms timer would add the browser's rendering to frameworks that update the DOM inside the click (Wingfold, vanilla JS) only, so it is not used (its results: `compare/ui/results/ui-timer-wait.json`)
- Measured on 2026-12-22 with the frameworks taking turns, one round each. UI times still vary by 10–20% between runs on this VM
- A remaining feature gap: no run-time image conversion (external images or expression `src`)
- The API row: a 4-core Linux aarch64 VM, Node 22.24, the server on one core and oha on another, the median of 3 runs (2026-12-20; `compare/server/results/server-2026-12-20.json`). The other rows are from the 2-core VM above
- To reproduce: `compare/ui` (`npm install && npm run build && npm run bench`), `compare/fullstack` (`npm install` in each directory, then `node run.mjs`), `compare/server` (`npm install && node run.mjs`). Load is generated with [oha](https://github.com/hatoo/oha) (on the PATH, or point `OHA` to it; Chrome is found by itself, or set `CHROME_BIN`)
