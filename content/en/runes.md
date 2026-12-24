---
description: How to write $state, $derived, $derived.heavy, $effect, $props and $context, and when each is computed or runs.
---

Runes are names starting with `$` that the compiler treats specially. They work in the `<script>` of a `.wf` file and in `.wf.ts` modules (not in `<script host>`: WF101). No import is needed.

| Rune | What it does |
|---|---|
| [`$state`](#state) | a value that changes; whatever reads it updates by itself |
| [`$derived`](#derived) | a value computed from other values |
| [`$derived.heavy`](#derivedheavy) | a derived value computed in a Web Worker |
| [`$effect`](#effect) | code that runs again whenever values change (work outside the DOM) |
| [`$props`](#props) | the values a parent passes |
| [`$context`](#context) | a value for every component below |

## `$state`

```ts
let count = $state(0)                 // a number is f64
let n = $state<i32>(0)                // an integer (the type annotation picks the kind of number)
let name = $state("")
let user = $state<User | null>(null)
let todos = $state([{ id: 1, title: "A", done: false }])
```

- Reading gives the value, assigning updates it: write `count++` and `name = "Ada"` as with any variable
- Only the template expressions, `$derived` values and `$effect`s that read it update. The component is never redrawn as a whole
- Objects and arrays are tracked all the way in: `user.name = "Ada"`, `todos.push(…)` and `todos[i].done = true` are updates too
- The type annotation picks the kind of number (`f64` when left out, `$state<i32>(0)` for an integer); it is the type used when the code runs in WASM
- Updates are batched: however often a value is assigned, the screen updates once, in the next microtask

```wf live
<script lang="ts">
  let count = $state(0)
  let user = $state({ name: "Ada", tags: ["admin"] })
</script>

<button onclick={() => count++}>count: {count}</button>
<button onclick={() => (user.name = user.name === "Ada" ? "Grace" : "Ada")}>Change the name</button>
<button onclick={() => user.tags.push("tag" + user.tags.length)}>Add a tag</button>
<p>{user.name}: {user.tags.join(", ")}</p>
```

**Sharing between components**: a `$state` made at the top level of a `.wf.ts` module and exported is shared by every component that imports it ([Using from JavaScript](/docs/using-from-js)).

```ts
// store.wf.ts
export const counter = $state({ count: 0 })
export function increment() { counter.count++ }
```

**Inside functions**: `$state` and `$derived` also work in functions, of components and of `.wf.ts` modules. Each call makes its own; hand them out through getters.

```ts
// counter.wf.ts
export function counter(start = 0) {
  let n = $state(start)
  const double = $derived(n * 2)
  return { get n() { return n }, get double() { return double }, add() { n++ } }
}
```

## `$derived`

```ts
let total = $derived(items.reduce((s, x) => s + x.price, 0))
let visible = $derived(todos.filter((t) => t.title.includes(query)))
```

- Computed again when a value the expression read changes; changes to values it did not read do nothing
- Read it like any variable; there is no function to call
- Read in many places, it is still computed once
- Do not change values or touch the DOM in the expression (that is what `$effect` is for)

```wf live
<script lang="ts">
  let items = $state([
    { name: "Pen", price: 120, qty: 2 },
    { name: "Notebook", price: 300, qty: 1 },
  ])
  let total = $derived(items.reduce((s, x) => s + x.price * x.qty, 0))
  let count = $derived(items.reduce((s, x) => s + x.qty, 0))
</script>

{#each items as it, i (it.name)}
  <p>{it.name} {it.price} ×
    <button onclick={() => items[i].qty > 0 && items[i].qty--}>−</button>
    {it.qty}
    <button onclick={() => items[i].qty++}>+</button>
  </p>
{/each}
<p><b>{count} items, {total} in total</b></p>
```

## `$derived.heavy`

```ts
let stats = $derived.heavy(summarize(rows))   // undefined until the first result arrives
```

- Like `$derived`, it makes a value from an expression, but the computation runs in a Web Worker (another thread). The main thread keeps running meanwhile
- In the browser it is `undefined` until the first result arrives. During later runs it keeps the last result that arrived
- When a dependency changes again during a run, the old result is not applied, and it runs again afterwards with the latest values
- An expression goes to the Worker when it uses only functions of the same file, functions imported from the app's `.ts` files, and built-ins. Other expressions, and environments without Workers, are computed on the main thread and applied on the next task (`wingfold build` says why)
- Server rendering computes it in place like a plain `$derived`
- It works with every engine: static JS, WebAssembly and dynamic JS. See [Web Workers](/docs/workers)
- In the template, also write what to show while it is `undefined`: `{stats?.count ?? "computing…"}`

## `$effect`

```ts
$effect(() => {
  document.title = `${count} items`                // runs whenever count changes
  const t = setInterval(tick, 1000)
  return () => clearInterval(t)                    // runs before the next run, and when the component goes away
})
```

- Runs once after the component is in the document, and again whenever a value it read changes
- A returned function is the cleanup. It is called right before the next run and when the component is removed (by `{#if}` too)
- Use it for `document.title`, timers, event listeners, working with elements from `bind:this`, external libraries, saving to `localStorage`
- To make a value to show, use `$derived` instead
- It does not run in server rendering (the browser runs it after hydration)

```wf live
<script lang="ts">
  let running = $state(true)
  let seconds = $state(0)

  $effect(() => {
    if (!running) return
    console.log("start")
    const t = setInterval(() => seconds++, 1000)
    return () => {
      clearInterval(t)
      console.log("cleanup")
    }
  })
</script>

<button onclick={() => (running = !running)}>{running ? "Stop" : "Start"}</button>
<p>{seconds} s</p>
```

Open the Playground's console and press the button: stopping logs "cleanup", starting logs "start". `seconds` is not read in the `$effect` itself (only later, inside `setInterval`), so the `$effect` does not run again every second.

- Writing a value inside the same `$effect` that reads it makes it run again without end. Keep the values it reads apart from the values it writes

## `$props`

```ts
let { title, count = 0, onpick, children, ...rest }: {
  title: string
  count?: number
  onpick?: (id: number) => void
  children?: Snippet
  [key: string]: unknown
} = $props()
```

- Receives the attributes a parent passes, by destructuring. The annotation is the type of the props, also used to check where the component is used
- `= value` sets the value used when nothing is passed
- `...rest` collects the rest, to pass on to an element: `<button {...rest}>`
- When a passed value changes, only the parts that read that prop update
- Function props let a component tell its parent about something (`onpick?.(id)`); there is no `dispatch`
- What is written between the tags arrives as `children` (a `Snippet`; see [Blocks](/docs/blocks#snippet-and-render))

## `$context`

```ts
// a component above
$context.set("theme", { get name() { return dark ? "dark" : "light" } })

// a component below (child, grandchild, …)
const theme = $context.get<{ name: string }>("theme")
```

- `$context.set(key, value)` passes a value to every component below, without relaying it through props
- `$context.get<Type>(key)` receives it; `undefined` when there is none
- Call them while the `<script>` first runs (not inside event handlers and the like)
- The value itself is not replaced later. For values that change, pass an object with getters, as above, or a `$state` object
- It reaches components in server rendering as well

See also: [Blocks](/docs/blocks), [Template Syntax](/docs/template-syntax), [Runtime Functions](/docs/runtime)
