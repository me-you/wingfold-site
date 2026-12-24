---
description: How the numeric part of a component moves into WebAssembly while the rest stays in JS, as one dependency graph.
---

`wingfold build --wasm` moves **the numeric part** of components into WebAssembly. The rest runs as in the JS output and reads WASM values through "proxy signals", so the whole forms one dependency graph.

What moves to WASM:
- `$state` of type `i32` / `f64` / `boolean` / `string`, and `$derived` computed only from them
- functions that only update them, and inline event handlers (`onclick={() => count++}`)
- numeric, boolean and string bindings of the root block (text and attributes)

## Arrays and structs

Arrays whose element type is declared as an `interface` (`$state<Task[]>(...)`) are handled inside WASM or static JS. Arrays without a declaration stay in JS.

```ts
interface Task { id: i32; title: string; done: boolean; points: i32 }   // fields are numbers, booleans and strings
let tasks = $state<Task[]>([])
let visible   = $derived(tasks.filter(t => showDone || !t.done))      // a new array
let doneCount = $derived(tasks.filter(t => t.done).length)           // counted in one loop without an intermediate array
let total     = $derived(tasks.reduce((s, t) => s + t.points, 0))
function toggle(id: i32) {                                           // typed parameters are accepted
  const i = tasks.findIndex(t => t.id === id)                        // const local variables
  if (i >= 0) tasks[i].done = !tasks[i].done                         // changing an element's field
}
function clearDone() { tasks = tasks.filter(t => !t.done) }          // compacted in place
```

- Layout: each element is a fixed-size record (8 bytes per field), stored contiguously, in linear memory with WASM and in one Float64Array with static JS
- Computation: `filter` (any number of stages), `length`, `some`, `every`, `findIndex`, `reduce`
- Sorting: `arr.toSorted(cmp)`, `[...arr].sort(cmp)` and `arr.slice().sort(cmp)` in derived values, `arr.sort(cmp)` in handlers. A **stable sort** like JS (ties keep their order), so the three outputs agree. Comparison functions can use numeric and boolean fields, string `<` `<=` `>` `>=`, and `a.localeCompare(b)` (with one argument)
  - Comparison functions that sort by keys **extract each row's key once** before sorting: `a.x - b.x` (`b.x - a.x` for descending), `-(…)`, `a.s.localeCompare(b.s)`, `a.x < b.x ? -1 : a.x > b.x ? 1 : 0` (any direction and order), and these joined with `||`. Other comparison functions compare as written
  - When all keys are integers whose ranges multiplied fit in 32 bits (string ranks, integer fields), the keys are packed into one integer and radix-sorted (8 bits at a time, skipping digits that are the same for every row). No comparison happens at all, so the work is proportional to the number of rows
  - Other keys (decimals and the like) are radix-sorted on the keys' bits with WASM (with the sign adjusted, the order of the bits matches the order of the numbers). With static JS, sorting with the comparison function was faster for numbers read straight from the rows, so that is used
  - The array is checked for already being in order first; if so, nothing happens. With NaN among the keys the comparison function's result disagrees with the key order, so the comparison function sorts then (randomized tests of 600 operations mixing NaN, ±Infinity and -0 check that the results agree on all three outputs)
- Comparing strings: each string in the string table has a "rank" (its position in sort order), and the engine compares ranks
  - Two orders: `<` and the like use JS's UTF-16 code unit order; `localeCompare` uses the default `Intl.Collator` order (strings equal under collation, such as `é` and `e` + a combining mark, share a rank)
  - The rank table gets each new string inserted by binary search (re-sorted when 33 or more arrive at once, and after unused strings are cleaned up). Ranks are written just before the engine is called, only when they changed
  - Re-ranking never changes the order of two strings, so counts such as `people.filter(p => p.name < "m").length` are updated incrementally too
- Transformation: `map` whose result is declared as an array of an interface, like `$derived<Row[]>(xs.map(x => ({ ... })))`
- Nesting: a callback can loop over another array (or the same one). Example: `players.filter(p => !players.some(q => q.team === p.team && q.score > p.score))`
- Handlers: `push({...})`, `arr[i].f = …` (`++` and `+=` too), `splice(i, n)`, `arr = []`, `arr = arr.filter(...)`, `arr.sort(cmp)`
- Incremental aggregates: these aggregates over state arrays, whose condition and value depend **only on the row's own fields**, are not recomputed from scratch
  - Counts and sums: `arr.length`, `arr.filter(p).length`, `arr.reduce((s, x) => s + expression, initial)` (integer sums). The difference between a row's contribution just before and just after a change (1 / 0 for counts, the added value for sums) is applied
  - Maximum and minimum: `arr.reduce((m, x) => Math.max(m, expression), constant)` (`min` too, arguments in any order). A new value at or above the current maximum replaces it, and the whole is recomputed **only when the row that held the maximum got smaller**. Decimals cause no error here, so they are covered
  - `some`, `every`, and counts inside expressions: for ones that are part of an expression, like `items.some(p)`, `items.length > 0 && items.every(p)` and `a.filter(p).length * 10 + …`, a hidden value holding "the number of rows meeting the condition" is kept incrementally, and the expression reads it (`some` is whether it is at least 1, `every` whether the rows not meeting it are 0)
  - `push` adds the new row's contribution, and sorting does nothing. Only `splice`, compaction, `arr = []` and replacing the array recompute the whole
  - Decimal sums accumulate error under repeated additions and subtractions, so they are not covered (recomputed every time)
  - Randomized tests of 1,000 operations on all three outputs check that incrementally kept values always equal values counted from scratch
- Memory: reused through free lists by size. Destroying an instance frees its arrays too (550 create-and-destroy cycles leave memory flat)
- Exchange with JS: arrays assigned from JS (fetch results and the like) are converted and written at once. When JS code reads a whole array, it is converted to JS objects **only when actually read**
- `{#each array as t (t.field)}`: the array is not converted to JS objects. Each row reads its values through a "row view" (`t.title` and the like read straight from the engine's memory), and **only rows that changed** are redrawn. The list writes a row's text and attributes itself: they have no effect of their own. The list writes a row's text and attributes itself: they have no effect of their own
  - Each record has a version number, updated on every addition and change (carried over into arrays made with `filter`)
  - The engine reports "which rows were changed" (row changes) and "additions, removals, compaction and replacement" (shape changes) in the same buffer as DOM commands
  - With row changes only, `{#each}` checks **only those rows** (work proportional to the number of changed rows). After a shape change, the whole is matched by key and version, and only rows whose version changed are redrawn
  - Several `{#each}` blocks showing the same array each keep their own change log. When a key field is changed, the row is recreated under the new key

Strings are handled as numbers into **the string table**. The same string always gets the same number, so comparing is comparing numbers.

- Supported: `===` / `!==`, conditional expressions, `&&` / `||`, `!`, concatenation of constants, and template strings
- Concatenation of constants happens at compile time: `(big ? "big" : "") + " wf-1a2b"` → `big ? "big wf-1a2b" : " wf-1a2b"` (this is how scoped CSS class names get into WASM)
- Strings written from JS (input fields and the like) are added to the table, and strings no instance holds are cleaned up regularly (2,000 inputs keep the table under 400 entries)

```text
Linear memory
  [0, 64KiB)    command lane (u32): a header (magic, version), then DOM commands
                in the ByteMod command format v1
  [64KiB, 96KiB) number lane (f64): numbers the commands refer to
  [96KiB, …)    one frame per instance (8-byte values × N + change flags); frames of destroyed instances are reused

One update (a handler call, or a write from JS)
  run the statements → write only values that changed
  → recompute derived values in the order fixed at compile time (only those whose dependencies changed; stop when the result is the same)
  → write DOM commands for bindings that changed, and change notices for the JS side
JS applies the commands at once (one round trip across the boundary)
```

`wingfold build --wasm` reports what moved to WASM and what stayed in JS, with reasons. Values JS never reads get no JS proxy object.

#### Blocks the module builds

The module also builds some blocks of the root block itself, with ByteMod commands: it copies the block from a template (`CLONE_TEMPLATE`), puts it in place, writes its values, and takes it out again. JS only registers the block's anchor.

- `{#if}` / `{:else if}` / `{:else}` whose tests the module can compute
- Keyed `{#each array as t (t.field)}` (or without a key: by position) over a state or derived array of the module. The module compares the keys, keeps the longest run of rows already in order and moves only the others, creates and removes rows, and writes the values of rows whose record changed. When a handler only writes fields (`arr[i].f = …`), it checks only those rows
- A block's content qualifies when it is markup, text and attributes computed from the module's values (and, in a row, from the row's fields), and events whose handler the module runs (`onclick={() => …}`, a function without parameters, or in a row a handler that uses the row only through its key, such as `onclick={() => remove(t.id)}`). Any other block (one containing components, nested blocks or `bind:`, a row that uses its index, `{:else}` of `{#each}`, a handler taking arguments, markup the browser's parser would restructure such as tables) renders through JS, block by block
- The block-building part of the runtime and ByteMod's light applier (`@bytemod/applier/core`, a copy inside the runtime), 8.2 KB minified / 3.1 KB brotli together, are loaded once, only by modules that build blocks. A module grows by about 1 KB brotli for its first list and about 0.1 KB for each further one
- Long lists go to the DOM in several batches (the module hands over the commands so far when the lanes are full)
- Hydration takes over the server's rows and branches in place
- Not for `<script lang="ts" worker>` components (their module runs in a Worker)

## Loading the WASM (`--wasm-load`)

| Option | Output | How it is loaded | Suited for |
|---|---|---|---|
| `fetch` (default) | `<Name>.js` + `<Name>.wasm` | fetches `new URL("./<Name>.wasm", import.meta.url)`. Served as `application/wasm`, it compiles while downloading | browsers; the browser caches `.wasm` separately |
| `import` | `<Name>.js` + `<Name>.wasm` | `import $wasm from "./<Name>.wasm"`: receives a `WebAssembly.Module` the runtime or bundler compiled beforehand | **Cloudflare Workers** (they cannot compile WASM from bytes at run time, so this is required), bundlers that support importing `.wasm` |
| `embed` | `<Name>.js` only | embedded in the JS as base64 (about 1.33× the size) | shipping a single file. Does not work on Workers |

- When `fetch` ends up with a `file:` URL (running the output directly on Node, Deno or Bun), the file is read directly. That part is written so bundlers leave it out
- On Workers, `e2e/workers` builds Ledger with `--wasm-load import`, calls its handlers 500 times in workerd through wrangler, and checks that every value equals the result of the same `.wasm` on Node. The `embed` output does not start in workerd ("top-level await never resolved")

## Measurements (jsdom, 3 runs)

The same computation plan can also generate a JS engine (`--static-js`; the default chooses per component, see [Choosing the Output](/docs/choosing-output)). The exchange mechanism is the same too, so **the effect of the computation strategy** and **the effect of WASM itself** can be measured apart.

| | JS (run-time tracking) | static JS (compile-time order) | WASM |
|---|---|---|---|
| 300 chained derived values, 1 binding: framework time per update | 96–137 µs | 21–33 µs | 16–19 µs |
| 5,000 small components: framework memory per component | about 4.21 KB | about 3.24 KB | about 2.77 KB |
| same: click handling speed | 50–54 per ms | 63–65 per ms | 57–68 per ms |

- "Framework" excludes the time jsdom spends dispatching events and the memory of the DOM nodes themselves
- **Most of the speed comes from the computation strategy**: dropping run-time tracking and computing in an order fixed at compile time is 3–5× faster on its own. WASM adds about 1.1–1.8× on top
- For small updates with little computation, static JS and WASM are about the same (crossing the boundary offsets the faster computation)
- **WASM uses the least memory**: values are packed into frames in linear memory, about 1.4 KB (about 34%) less than the JS output. Static JS also uses less, since it needs no JS proxy objects
- In short: the computation strategy works with both outputs, and WASM adds more where "computation is heavy" or "there are many instances"

**Large data** (an array of 20,000 items; each change of one item recomputes three derived values: a count, a sum and a condition)

| | JS | static JS | WASM |
|---|---|---|---|
| one update | 751–986 µs | 68–82 µs | 42–71 µs |
| memory for the data | JS heap about 1.4 MB | heap about 0.3 MB + the array about 0.47 MB | heap about 0.3 MB + linear memory 1 MB (about 0.47 MB used) |

- Where arrays are handled, static JS is about 11× and WASM about 16× faster. The count and `some` are incremental; only the decimal sum is recomputed every time
- The data itself is 20,000 items × 3 fields × 8 bytes ≈ 470 KB, about a third of holding it as JS objects
- WASM linear memory grows in 1 MB steps and never shrinks (free space is reused)

**Lists** (`{#each}` showing every item, changing one row at a time; each update also recomputes a count)

| | JS | static JS | WASM |
|---|---|---|---|
| 2,000 rows: one update | 3.1–4.1 ms | 46–75 µs | 58–82 µs |
| 20,000 rows: one update | 67–79 ms | 51–82 µs | 55–116 µs |
| DOM writes | 3 | 3 | 3 |

- Unchanged attribute values are not written, so every output writes to the DOM only 3 times: the changed row and the count
- Static JS and WASM check and redraw only changed rows, and update the count (`items.filter(t => t.done).length`) incrementally, so nothing is proportional to the number of rows. 20,000 rows take about as long as 2,000, about 1,000× faster than the JS output

**Lists in Chrome** (10,000 rows with a class and two values each; `{#each items as t (t.id)}` in the root block; headless Chrome, median of 7 runs)

| | static JS | WASM (the module builds the rows) |
|---|---|---|
| show 10,000 rows | 46–53 ms | 30–38 ms |
| change one row | 10 µs | 6.5–7.5 µs |
| change every 10th row (1,000 rows) | 16–17 ms | 4.9–5.6 ms |
| swap two rows | 14–15 ms | 4.2–5.1 ms |
| reverse the list | 22–24 ms | 9–11 ms |
| remove every row | 11–12 ms | 2.6–3.2 ms |

**Sorting** (20,000 items sorted again in a handler; median of 5 runs)

| | JS | static JS | WASM |
|---|---|---|---|
| alternating between two integer keys and one | 2.3 ms | 2.0 ms | 0.67 ms |
| decimal keys (alternating between two unrelated orders) | 4.6 ms | 2.8 ms | 1.0 ms |
| strings: alternating `<` order and `localeCompare` order | 5.0 ms | 1.5 ms | 0.98 ms |
| strings: renaming one item, then sorting | 1.6 ms | 0.46 ms | 0.62 ms |

- Static JS and WASM extract each row's key once before sorting, instead of reading fields or the rank table on every comparison
- Sorting strings needs no rank-table lookup per comparison: ranks are integers, so it becomes a radix sort. With WASM it is about 5× faster than the JS output
- Static JS generates dedicated code per sort site with the comparison function inlined (a shared function taking comparison functions defeats call optimization). Radix sorting by keys uses one shared function
- The fourth row is an example of a nearly sorted array. Radix sorting takes work proportional to the number of items regardless of order. Ranking the new name takes one insertion into the rank table

## Current limitations

- Props, values from `.wf.ts`, `$derived.heavy` and async functions stay in JS (`wingfold build --wasm` reports why)
- Arrays: arrays without an `interface` declaration, structs containing arrays or structs, `map` without a declared type, `localeCompare` with locales or options, sorting inside callbacks, and `reduce` that refers to an outer accumulator stay in JS
- Row views are used when the engine's array is passed to `{#each}` as it is and the key has the form `t.field`. Otherwise (`{#each tasks.filter(...) as t}` and the like), rows are converted to JS objects before rendering
- Concatenating changing strings (`name + "!"` and the like) and string methods such as `.length` stay in JS
- WASM renders the root block's bindings and builds the root block's `{#if}` and `{#each}` whose content qualifies (see "Blocks the module builds"). Inside other blocks, JS reads WASM values and renders
- Lists the module builds go in several batches; other updates hold up to 4,096 DOM commands
