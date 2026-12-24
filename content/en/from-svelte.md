---
description: Wingfold is written much like Svelte 5, with some things Svelte has left out. What is the same, what differs, and how to rewrite it.
---

`.wf` follows Svelte 5's runes, so if you have written Svelte you can read and write it right away. It is not Svelte, though, and some things are not there. When you write one of them, the compiler reports a code such as `WF5xx` with the fix ([Error Reference](/docs/errors)).

## The same

- Runes: `$state`, `$derived`, `$effect`, `$props`
- Blocks: `{#if}`, `{#each … (key)}`, `{#await}`, `{#snippet}`, `{@render}`
- `class:name`, `bind:value`, `bind:checked`, `bind:this`, events written as `onclick={…}`
- Scoped `<style>` and `:global()`
- Kit's files: `+page.wf`, `+layout.wf`, `load` and `actions` in `+page.ts`, `+server.ts`, `+error.wf`, `(group)` and `[id]` (close to SvelteKit's layout, but there is no catch-all such as `[...slug]`; the SPA router's `*rest` takes the rest of a path)

## To rewrite

| Svelte | Wingfold | When written by mistake |
|---|---|---|
| `on:click={f}` | `onclick={f}` | WF502 |
| `bind:group`, `bind:innerHTML` and the like | none (only `bind:value`, `bind:checked`, `bind:this`) | WF502 |
| `style:color={c}` | `style="color: {c}"` | WF502 |
| `transition:`, `in:`, `out:`, `animate:` | none (CSS transitions and `class:`) | WF502 |
| `use:action` | none (`$effect`) | WF502 |
| `<slot />`, `let:` | `children: Snippet` with `{@render children()}`, arguments to `{#snippet}` | WF501 / WF502 |
| `<svelte:head>` | `title()`, `meta()`, `links()` in `+page.ts` | WF501 |
| `<svelte:window onkeydown>` | `addEventListener` in `$effect` (removed by the returned function) | WF501 |
| `{@html s}` | none (build it with elements) | WF001 |
| `{@const x = …}` | none (`$derived` or a function) | WF001 |
| `{#key k}` | none | WF001 |
| `export let x` | `let { x } = $props()` | WF503 |
| `$: y = x * 2` | `let y = $derived(x * 2)` | WF503 |
| `$bindable()` | none (pass a function that changes it as a prop) | WF503 |
| `$derived.by(() => …)` | `$derived(expression)` | WF503 |
| `$inspect(x)` | `$effect(() => console.log(x))` | WF503 |
| `$effect.pre`, `$state.raw`, `$state.snapshot` | `$effect`, `$state`, the value itself | WF503 |
| `import { onMount } from "svelte"` | `$effect` | WF503 |
| stores (`writable`, `$store`) | `$state` in a `.wf.ts` | WF503 (the import) |
| `createEventDispatcher` | pass functions as props | WF503 |

## Common rewrites

**Props**

```svelte
<!-- Svelte 4 -->
<script>
  export let name = "";
</script>
```

```wf
<!-- Wingfold -->
<script lang="ts">
  let { name = "" }: { name?: string } = $props()
</script>
```

**Slots → snippets**

```svelte
<!-- Svelte -->
<div class="card"><slot /></div>
```

```wf
<!-- Wingfold -->
<script lang="ts">
  let { children }: { children: Snippet } = $props()
</script>

<div class="card">{@render children()}</div>
```

**On mount (`onMount`)**

```wf
<script lang="ts">
  let width = $state(0)
  $effect(() => {
    const onResize = () => (width = innerWidth)
    onResize()
    addEventListener("resize", onResize)
    return () => removeEventListener("resize", onResize)   // removed when the component goes
  })
</script>
```

**Stores → `.wf.ts`**

```ts
// lib/cart.wf.ts
export const cart = $state({ items: [] as string[] })
export function add(item: string) {
  cart.items.push(item)
}
```

Any component reads and writes it with `import { cart, add } from "./lib/cart.wf.ts"`, without a `$` prefix.

**Telling the parent (`createEventDispatcher`)**

```wf
<script lang="ts">
  let { onselect }: { onselect: (id: number) => void } = $props()
</script>

<button onclick={() => onselect(1)}>Select</button>
```

## Only in Wingfold

- **Number types from annotations**: `$state<i32>(0)` is an integer; without one it is `f64`. It also tells the compiler what can move to WASM
- **`<script host>`**: code that always runs in JS (fetch, reading the DOM, other libraries), kept apart
- **`$context`**: in place of `setContext` / `getContext`
- **`$derived.heavy`**: a derived value computed in a Web Worker (not in Svelte; [Web Workers](/docs/workers))
- **Engines chosen for you**: static JS or WebAssembly per component ([Choosing the Output](/docs/choosing-output))

## Moving a project

1. Rename `.svelte` to `.wf`
2. Run `wingfold check`: everything that is not supported is listed with its code and fix (`--json` for AI assistants and tools)
3. Fix them with the table above
4. Check the types with `wingfold check --types`

Vue and React components convert automatically with `wingfold convert` ([Coming from Vue & React](/docs/migration)).
