---
description: Which build option to use, and how the compiler chooses between static JS, dynamic JS and WebAssembly.
---

**Usually you set nothing.** By default Wingfold chooses how each component runs. The options below are for limiting the output, or for comparing and checking performance.

| What you want | Option |
|---|---|
| everyday development | nothing |
| no `.wasm` files | `--static-js` |
| comparing WASM performance | `--wasm` |
| prefer WASM for one component | `<script lang="ts" engine="wasm">` |
| comparing with run-time tracking JS | `--dynamic-js` |
| no way to serve `.wasm` as a separate file | `--wasm-load embed` |

| Option | How the numeric part runs | When |
|---|---|---|
| none (default), `--auto` | **chosen per component**: components where the compiler finds a computation-heavy pattern use WebAssembly, components with lists of records (`interface`) use static JS (an order fixed at compile time), the rest JS with run-time dependency tracking | almost always |
| `--static-js` | all JS (in an order fixed at compile time) | when no `.wasm` should be shipped |
| `--wasm` | every computation WebAssembly can take (what it cannot stays in JS; no `.wasm` when there is nothing to move) | screens with heavy computation or many instances |
| `--dynamic-js` | run-time dependency tracking | a baseline for comparison, isolating bugs |

**When "JS with run-time dependency tracking" is chosen automatically**: a component that keeps no array of records in an engine (a few values: a compiled engine would save about a microsecond per update for about ten times the code), and a component where a `<script>` function that could not move to WASM changes an array's values (for example, a list that does `rows[i].label = …` or `rows = rows.concat(…)` in JS). With WASM and static JS the array's contents live on the engine side, so changing them from JS means taking the whole array out and writing it back. `wingfold build` gives the reason, like "auto → JS with run-time dependency tracking (update(), which runs in JS, changes the array rows; …)".

- However many times JS changes the array in the same handler, taking out and writing back happen once (with `--static-js` or `--wasm`). Reading another engine value or calling a WASM function before the write-back writes it back first

**When WASM is chosen automatically** (patterns where WASM is expected to be faster):

- sorting arrays (`toSorted`, `[...arr].sort`, `arr.sort` in handlers): about 2–3× faster under the measurement below
- derived values that walk an array every time (filtered arrays, decimal sums and others that cannot be kept incrementally): work proportional to the data runs every time
- chains of 32 or more derived values

**The order of the automatic choice**: the first row that applies decides.

| # | Condition | Engine |
|---|---|---|
| 1 | `<script engine="wasm">` with computation WASM can take | WebAssembly |
| 2 | `<script engine="js">` | static JS |
| 3 | `<script worker>` with computation WASM can take | WebAssembly (that part runs in a [Web Worker](/docs/workers)) |
| 4 | a computation-heavy pattern (the three above) | WebAssembly |
| 5 | no array of records for an engine to hold, or JS functions rewrite it | dynamic JS |
| 6 | anything else (lists of records) | static JS |

`<script worker>` with nothing WASM can take is a build error (WF406). A component that sorts and also rewrites the array from JS gets WebAssembly, since row 4 comes first.

**Components can decide for themselves**: `<script lang="ts" engine="wasm">` chooses WASM whenever there is a computation WebAssembly can take (what it cannot stays in JS; no `.wasm` when there is nothing to move); `engine="js"` is static JS (not dynamic JS). The attribute is read only by the automatic choice. The size of the data is unknown at compile time (neither arrays passed as props nor arrays filled by `fetch` say how many items they will hold), so when you know "this list will have tens of thousands of items" or "this sort has only 10", say so in the component. Builds with `--wasm`, `--static-js` or `--dynamic-js` of `wingfold build` do not read it (everything goes one way).

Aggregates that can be kept incrementally (`length`, counts, integer sums, maxima and the like) and small updates run about as fast with static JS as with WASM in the measurement below, so they stay in JS (no round trip to fetch a `.wasm`). `wingfold build` prints the choice and the reason per component, like "auto → WASM (sorts an array)" ("WASM" in `wingfold check --explain` is the analysis saying a value **can** run in WASM, not the engine chosen: Counter shows WASM everywhere with `--explain`, yet the automatic choice is dynamic JS). In the samples, Board, Roster, Sorter and the others that sort arrays become WASM.

**In development**, pages with the debug panel (`wingfold kit dev`, `wingfold build --dev`, `@wingfold/vite` with `devtools: true`) say so (in the console once per component, and next to the component in the panel as "few items") when WASM was picked for a sort or a pass over an array but its largest array has fewer than 100 items after a few updates. With so few items WASM saves at most about 0.02 ms per update. Set `engine="js"` to go without the `.wasm`, or `engine="wasm"` to keep it without the message.

**Why** (measured; medians of 3–6 runs in jsdom and 7 in Chrome):

| | static JS | WASM |
|---|---|---|
| small updates (changing one row of 2,000 or 20,000) | 47–78 µs | 43–68 µs (the same) |
| a derived value walking a 20,000-item array every time | about 72 µs | about 57 µs (about 1.25×) |
| updating 300 chained derived values | 56 µs | 36–47 µs (about 1.2–1.5×) |
| sorting 20,000 items | 1.5–2.8 ms | 0.67–1.0 ms (2–3×) |
| framework memory per instance | 3.48 KB | 2.75 KB (21% less) |
| output size (the 17 components of `examples/`, brotli; `node e2e/bench/cost.mjs` on the 2026-12-22 sources) | 48.1 KB | 34.9 KB (JS 10.5 KB + .wasm 24.3 KB) |
| first view (Chrome, a simulated 40 ms round trip, 9 components) | 286 ms | 351 ms (326 ms with preloading, 280 ms embedded) |

- WASM's main trade-off is the first load: the `.wasm` is fetched after the component's JS starts, one round trip later. Compiling itself is fast (under 1 ms per module in Chrome and Node)
- The output is actually smaller with WASM (static JS writes the computation out as JS). Embedding (`--wasm-load embed`) saves the round trip but is larger, by base64 (about 1.33×)
- Hence the default: "WASM only for components it speeds up, JS without a round trip for the rest", and **Kit preloads the `.wasm`** to cut the wait after the JS loads ("Preloading `.wasm` in Kit" below)
- Benchmarks: `e2e/bench/run.mjs` (update speed, memory), `e2e/bench/cost.mjs` (output size, compile time)

**Preloading `.wasm` in Kit**: Kit's client build also chooses per component and writes each WASM component's `.wasm` next to its JS. The page's `<head>` lists the `.wasm` files the page (layouts included) uses as `<link rel="preload" as="fetch" type="application/wasm" crossorigin>`, so they download alongside the JS. On navigation the router adds the preloads together with loading the modules (each once). With a simulated 40 ms round trip in Chrome, the `.wasm` arrived at 103 ms with preloading, before the page's JS (123 ms), and at 253 ms without.
