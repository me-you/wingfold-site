---
description: How a .wf component is written: the script, the markup, reactive values, blocks and scoped styles.
---

A component is a reusable piece of the screen, written in one `.wf` file. First, a small example that runs on its own:

```wf live
<script lang="ts">
  let count = $state(0)
</script>

<button onclick={() => count++}>
  Clicked {count} times
</button>

<style>
  button { font-weight: bold }
</style>
```

| Part | Role |
|---|---|
| `<script lang="ts">` | state and logic (TypeScript) |
| markup | the structure of the screen (HTML with `{expressions}` and blocks) |
| `<style>` | CSS that applies to this component only |

## Many features together

An example that lines up the common ways of writing (related files and definitions such as `todos.wf.ts`, `TodoItem.wf`, `summarize` and `user` are left out). For each, see the sections below, [Runes](/docs/runes) and [Blocks](/docs/blocks).

```html
<script lang="ts">
  import { todos } from "./todos.wf.ts"     // state made in a .wf.ts works too
  let { header }: { header: Snippet } = $props()
  let count = $state<i32>(0)                // numbers are f64 unless annotated; i32 with a type annotation
  let query = $state("")
  let visible = $derived(todos.filter(t => t.title.includes(query)))
  let stats = $derived.heavy(summarize(todos))  // computed in a Web Worker (undefined until the first result)
</script>

<script lang="ts" host>
  // code that always runs in JS (fetch, reading the DOM, external libraries)
  export async function load() { return (await fetch("/api/todos")).json() }
</script>

{@render header()}
<input bind:value={query} />
<button onclick={() => count++}>{count}</button>
{#each visible as t (t.id)}
  <TodoItem todo={t} />
{:else}
  <p>None</p>
{/each}

{#await user}
  <p>Loading…</p>
{:then u}
  <p>{u.name}</p>
{:catch e}
  <p>{e.message}</p>
{/await}

<style> p { color: gray } </style>   <!-- by default only inside this component (:global() for the whole page) -->
```

**Toggling classes**: `<li class="item" class:done={t.done} class:active>` (`class:active` is shorthand for the variable `active`). They are merged with the static classes into one `class`, so server rendering, hydration and every output get the same classes (`examples/ClassToggle.wf`)

**Element references (`bind:this`)**: `<input bind:this={input} />` puts the element itself in a `$state`. It is set when rendered and goes back to `null` when the element goes away (`{#if}` and the like). `$effect` runs after rendering, so use it there (focus, measuring, drawing on a canvas, handing it to a library). Type checking makes sure the tag's type (`HTMLInputElement` for `<input>`) fits the variable. It cannot be used on components (`<Card bind:this>`, WF502). It does nothing in server rendering (`examples/Focus.wf`)

```ts
let input = $state<HTMLInputElement | null>(null)
$effect(() => { input?.focus() })
```

**`$effect` and `$context`** (JS that runs in the browser; available with every output)

```ts
// Runs after the component appears, and again whenever a value it read changes. The returned function runs before the next run and when the component goes away
$effect(() => {
  document.title = `${count} items`
  const t = setInterval(tick, 1000)
  return () => clearInterval(t)
})

// Passes a value to every component below (no need to pass it through props)
$context.set("theme", { get name() { return dark ? "dark" : "light" } })
const theme = $context.get<{ name: string }>("theme")   // in a child or grandchild
```

- `$effect` does not run in server rendering (the browser runs it after hydration). `$context` reaches components the same way in server rendering
- In WASM and static JS components too, values read or written inside `$effect` are emitted so that JS can reach them

`{#await value}…{:then v}…{:catch e}…{/await}`: until the Promise settles, the first part is shown; then `{:then}` (the value) or `{:catch}` (the error). A value that is not a Promise goes to `{:then}` at once. With `{#await value then v}…{/await}`, nothing is shown while waiting.

- When the value changes to another Promise, the earlier Promise's result is ignored (even if it settles late)
- The value of `{:then}` is passed as a changing value, like an `{#each}` item, so destructuring such as `{:then { name, age }}` works
- In server rendering, a Promise renders the pending part. The browser also renders the pending part once, even for a settled Promise, so the server's HTML hydrates as it is
- Type checking: `u` in `{:then u}` has the resolved type (`Awaited<T>`), `e` in `{:catch e}` is `any`

Each piece of syntax is covered, with examples you can run, in the reference: [Template Syntax](/docs/template-syntax), [Blocks](/docs/blocks) and [Runes](/docs/runes).
