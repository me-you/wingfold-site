---
description: Every diagnostic code that wingfold check, wingfold kit dev and wingfold convert report, with what causes it and how to fix it.
---

`wingfold check`, `wingfold kit dev` and `wingfold convert` report problems with a code. Each message comes with a `help` line that says how to fix it, and `wingfold check --json` gives the same in JSON (`file`, `line`, `column`, `severity`, `code`, `message`, `help`).

| Range | What it covers |
|---|---|
| WF0xx | Syntax errors |
| WF1xx | Reactivity (`$state`, `$props`, `bind:`) |
| WF2xx | Performance notes: where code runs in JS instead of WASM |
| WF3xx | Lists |
| WF4xx | What the JS output cannot handle |
| WF5xx | Svelte syntax that Wingfold does not have |
| WF6xx | The Rust server |
| WF7xx | `wingfold convert` (Vue and React) |
| TS… | TypeScript type errors (with `--types`) |

## Syntax (WF0xx)

### WF001

**Error** · A syntax error in the markup.

Unclosed tags, broken attributes and syntax that does not exist in Wingfold all end here. Three pieces of Svelte syntax are WF001 on purpose, each with a fix in `help`:

| Not in Wingfold | Write instead |
|---|---|
| `{@html s}` | Build the elements in the template |
| `{@const x = …}` | A `$derived` value or a function |
| `{#key k}` | Nothing; the same element updates in place |

### WF002

**Error** · A syntax error in `<script>` or `<script host>`. The message includes the parser's own message, at the position in the `.wf` file.

### WF003

**Error** · A syntax error in a template expression (`{…}`, an attribute value or an event handler).

## Reactivity (WF1xx)

### WF101

**Error** · `$state` or another rune is used in `<script host>`.

`<script host>` is code that always runs in JS (fetch, reading the DOM, other libraries). Reactive values belong in `<script>`; from `<script host>` you can read them and ask for updates.

```wf
<script lang="ts">
  let items = $state<Item[]>([])
</script>

<script lang="ts" host>
  // wrong: let items = $state([])
  export async function load() {
    return (await fetch("/api/items")).json()
  }
</script>
```

### WF102

**Error** · `bind:` is given something that is not a `$state`.

`bind:value`, `bind:checked` and `bind:this` write back into the variable, so it has to be a `$state` declared in `<script>`.

```wf
<script lang="ts">
  let query = $state("")
</script>

<input bind:value={query} />
```

### WF103

**Error** · `$props()` is not taken by destructuring. Write `let { a, b } = $props()`.

### WF104

**Error** · `$state` or `$derived` is not taken into a single variable. Write one declaration per value: `let count = $state(0)`. This is also reported where the value goes straight into something else (`return { n: $state(0) }`, a class field): put it in a variable first, and hand it out through a getter (`{ get n() { return n } }`).

### WF105

**Error** · A name the compiler uses itself (`$`, `$engine`, `$t0`, …) is declared. Give it another name: `import jQuery from "jquery"`, `import { $ as query } from "./dom.js"`. Names like `$store` or `$el` are free to use.

### WF106

**Error** · A value is exported from `<script>`, which runs once for each use of the component. Put what other files need in a `.ts` file (`.wf.ts` for `$state` and `$derived`) or in `<script host>`. Types can be exported. In `<script host>`, only `export default` is an error: the default export of a `.wf` file is the component.

## Performance notes (WF2xx)

Their severity is warning, but they are not problems and do not stop the build: they say which parts of a component run in JS instead of WASM, and why. They are shown only with `wingfold check --perf` or `--explain` (not by a plain `check`, nor by `--json` without those flags). You do not need to fix them; read them when you want a component to run more of its work in WASM.

### WF201

**Warning** · A derived value is computed in JS. The message lists the reasons. When dependencies pass through JS, propagation cannot stay in WASM; move what needs JS into a function in `<script host>` and put its result in a `$state`.

### WF202

**Warning** · A function in `<script>` runs in JS (for example because it uses `await` or calls a `<script host>` function). The message gives the reason.

### WF203

**Warning** · A function in `<script host>` could run in WASM. Moved to `<script>`, it runs in WASM without crossing the boundary.

### WF204

**Warning** · A value has a type WASM cannot represent, so it is kept in JS. With a type WASM can handle (`i32`, `f64`, `boolean`, `string`, a struct, or an array of those), it is managed on the WASM side.

## Lists (WF3xx)

### WF301

**Warning** · `{#each}` has no key.

With a key, DOM nodes are reused and moved when the list is reordered, instead of being rewritten.

```wf
{#each items as item (item.id)}
  <li>{item.name}</li>
{/each}
```

## JS output (WF4xx)

### WF401

**Error** · `<script>` or `<script host>` cannot be turned into JS. The message includes the reason.

### WF402

**Error** · A snippet that uses values from an enclosing block is not at the top level of the file. For now, the JS output needs such snippets at the top level of the component.

### WF403

**Error** · The generated JS module is not valid. This is a compiler bug: `help` contains the generated code. Please open an issue with the component.

### WF404

**Error** · `bind:` is given an expression instead of a variable name. Write `bind:value={name}`, not `bind:value={form.name}`.

### WF405

**Error** · `$props()` is used outside a component (for example in a `.wf.ts` file). Props exist only in `.wf` components.

### WF406

**Error** · A `<script lang="ts" worker>` component cannot run in a Worker, for one of two reasons:

- Nothing in it can run in WASM (`worker` runs the WASM part of the component in a Worker). If no Worker is needed, remove `worker`; `wingfold build --wasm` tells why things stay out of WASM
- A function that stays in JS writes a WASM value and then reads a WASM `$derived`. The Worker computes derived values after the function returns, so it would read the old one. Move the function into `<script>` so it runs in WASM, or read the value in a `$effect`

See [Web Workers](/docs/workers).

## Svelte syntax (WF5xx)

Wingfold looks like Svelte, so code written from memory of Svelte, by people or AI, can look right and still not work. These errors stop it at compile time, and each gives the Wingfold way in `help`.

### WF501

**Error** · A Svelte element: `<slot>`, `<svelte:head>`, `<svelte:window>` and the like.

| Svelte | Wingfold |
|---|---|
| `<slot />` | `children: Snippet` and `{@render children()}` |
| `<svelte:head>` | `title()`, `meta()` and `links()` in `+page.ts` |
| `<svelte:window onkeydown>` | `addEventListener` in `$effect` (removed by the returned function) |

### WF502

**Error** · A Svelte directive: `on:`, `style:`, `transition:`, `use:`, `let:`, `bind:group`, or `bind:this` on a component.

| Svelte | Wingfold |
|---|---|
| `on:click={f}` | `onclick={f}` |
| `style:color={c}` | `style="color: {c}"` |
| `transition:`, `animate:` | CSS transitions and `class:` |
| `use:action` | `$effect` |
| `bind:group`, `bind:innerHTML` | Only `bind:value`, `bind:checked` and `bind:this` exist |
| `<Card bind:this>` | Pass a callback prop; components cannot be bound |

### WF503

**Error** · Svelte runes and syntax: `export let`, `$:`, `$bindable`, `$derived.by`, `$inspect`, imports from `svelte` and the like.

| Svelte | Wingfold |
|---|---|
| `export let x` | `let { x } = $props()` |
| `$: y = x * 2` | `let y = $derived(x * 2)` |
| `$derived.by(() => …)` | `$derived(expression)` |
| `$inspect(x)` | `$effect(() => console.log(x))` |
| `onMount` from `svelte` | `$effect` |
| stores (`writable`) | `$state` in a `.wf.ts` file |

## Rust server (WF6xx)

### WF601

**Error** · With the Rust server, a component's server rendering cannot be translated to Rust.

For server rendering in Rust, the expressions the server needs (props, the initial values of `$state`, `$derived`, the template and the functions they call) are translated to Rust. Some things cannot be: `Promise`, arbitrary npm functions (tables from `@wingfold/runtime/table` excepted), `[...a]` in arrays, the options of `toLocaleDateString`, column groups in tables and the like. The message gives the reason.

Event handlers and `$effect` are not needed on the server, so anything goes there. To render a component only in the browser, write:

```wf
<script lang="ts" ssr="client">
  // rendered in the browser only (works with the TypeScript server too)
</script>
```

## wingfold convert (WF7xx)

`wingfold convert` turns `.vue`, `.jsx` and `.tsx` files into `.wf`. It reports what it could not convert exactly.

### WF701

**Warning** · Converted to something close but not identical; check the behavior. For example, `watch(src, cb)` becomes an `$effect` that skips its first run, and `useId` becomes a random id (it differs between the server and the browser, so pass an id in props instead).

### WF702

**Error** · Not converted: render functions, custom directives, `v-html`, class components, custom hooks, `forwardRef` and the like. The output has a `TODO` comment at the place.

### WF703

**Warning** · CSS that Wingfold does not take as is: Sass, CSS modules, `:deep()`, and imports of CSS files.

### WF704

**Warning** · An import with no Wingfold counterpart, such as vue-router, Pinia or React Query. Use Kit's router, `$state` in a `.wf.ts` file, and `load` instead.

## Kit settings

### KIT

**Error** · A mistake in `app/wf.json` or `app/i18n/*.json` stops a generated file (`$env.ts`, `$i18n.ts` and the like) from being written. Reported by `wingfold check --types`. Fix the setting the message names.
