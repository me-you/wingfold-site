---
description: "How to write {#if}, {#each}, {#await}, {#snippet} and {@render}, and what is redrawn when values change."
---

Blocks show parts of the markup depending on a condition, a list or a promise. A block starts with `{#name …}`, ends with `{/name}`, and is divided with `{:…}`.

| Block | Use it to |
|---|---|
| [`{#if}`](#if) | show markup depending on a condition |
| [`{#each}`](#each) | repeat markup for each item of a list |
| [`{#await}`](#await) | wait for a promise |
| [`{#snippet}` and `{@render}`](#snippet-and-render) | name a piece of markup, reuse it, pass it to a component |

"Run in Playground" at the top right of an example opens it in the Playground, where you can change it and see what happens.

## `{#if}`

```text
{#if condition}
  …
{:else if another condition}
  …
{:else}
  …
{/if}
```

- The conditions are tried from the top, and only the part of the first true one is shown. If none is true, the `{:else}` part is (or nothing, without `{:else}`)
- Any number of `{:else if}`; at most one `{:else}`, last
- A condition is a TypeScript expression (`a && b`, `list.length > 0`, `user?.admin`, …)

```wf live
<script lang="ts">
  let score = $state(70)
</script>

<input type="range" min="0" max="100" bind:value={score} />
<p>{score} points:
  {#if score >= 80}
    great
  {:else if score >= 50}
    passed
  {:else}
    almost
  {/if}
</p>
```

**When values change**

- While the **same** part stays shown, it is not recreated (only the expressions inside, such as `{score}`, update)
- When **another** part is shown, the old part is removed first and the new one created. `$effect` cleanups inside the removed part run, and the `$state` of components inside it is dropped (they start from their initial values when shown again)
- Keep state that must survive (such as what was typed into an input) in `$state` outside the `{#if}`

## `{#each}`

```text
{#each list as item}…{/each}
{#each list as item, index}…{/each}
{#each list as item, index (key)}…{/each}
{#each list as item (key)}…{:else}when empty{/each}
```

| Part | What to write |
|---|---|
| list | an array or any iterable (`Set`, `Map.values()`, …; `Array.from` is applied). `null` and `undefined` count as empty |
| item | a name, or destructuring (`{ id, title }`) |
| index | the position from 0. Optional |
| `(key)` | a value that tells rows apart (`todo.id`, …). Without it, warning WF301 |
| `{:else}` | what to show when the list is empty. Optional |

```wf live
<script lang="ts">
  let todos = $state([
    { id: 1, title: "Buy milk", done: false },
    { id: 2, title: "Read the docs", done: true },
  ])
  let next = 3
  let text = $state("")

  function add() {
    if (!text) return
    todos.push({ id: next++, title: text, done: false })
    text = ""
  }
</script>

<input bind:value={text} placeholder="To do" />
<button onclick={add}>Add</button>
<button onclick={() => (todos = [...todos].reverse())}>Reverse</button>

<ul>
  {#each todos as todo, i (todo.id)}
    <li>
      <input type="checkbox" checked={todo.done} onchange={() => (todos[i].done = !todos[i].done)} />
      {i + 1}. {todo.title}
      <button onclick={() => todos.splice(i, 1)}>×</button>
    </li>
  {:else}
    <li>Nothing to do</li>
  {/each}
</ul>
```

**With and without a key**

- **With a key**: a row whose key was there before keeps its elements (DOM) and is only moved. Rows with new keys are created; rows whose keys are gone are removed. After reordering, the text in an input, the focus and the state of components in a row **stay with that row**
- **Without a key**: the index (0, 1, 2, …) stands in for the key. After reordering, the elements stay where they are and only their contents change, so half-typed text appears to move to another row. Lists that are never reordered work fine without a key
- When the same key appears twice, the second becomes a row of its own. Keys should not repeat within a list

**What is redrawn when the list changes**

- `todos.push(…)`, `todos.splice(…)`, `todos.sort(…)` and the like are passed on as changes in order: only the added, removed or moved rows change
- `todos[i].done = true` and `todos[i] = x` redraw that row only
- Assigning a new array (`todos = todos.filter(…)`) still reuses the rows whose keys stay
- The item and the index are values that change inside a row, so when a row moves, `{i + 1}` updates too

## `{#await}`

```text
{#await value}
  while waiting
{:then result}
  when it succeeds
{:catch error}
  when it fails
{/await}

{#await value then result}…{/await}   ← nothing while waiting
{#await value catch error}…{/await}   ← only when it fails
```

- For a promise, the first part shows until it settles, then `{:then}` on success or `{:catch}` on failure. Both `{:then}` and `{:catch}` are optional
- A value that is not a promise goes to `{:then}` at once
- Destructuring works too: `{:then { name, age }}`

```wf live
<script lang="ts">
  let job = $state<Promise<string> | string>("Nothing yet")
  let runs = 0

  function start(ok: boolean) {
    const n = ++runs
    job = new Promise<string>((resolve, reject) =>
      setTimeout(() => (ok ? resolve(`run ${n}: done`) : reject(new Error(`run ${n}: failed`))), 800),
    )
  }
</script>

<button onclick={() => start(true)}>Succeed</button>
<button onclick={() => start(false)}>Fail</button>

{#await job}
  <p>Loading…</p>
{:then v}
  <p>{v}</p>
{:catch e}
  <p style="color: crimson">{e.message}</p>
{/await}
```

**When the value changes**

- When the value becomes another promise, the result of the previous one is ignored, even if it settles later, so an old result never overwrites a newer one (press a button twice quickly in the example above)
- With server rendering, a promise shows the waiting part. The browser also shows the waiting part once, so it can take over the server's HTML as is
- Type checking: `u` in `{:then u}` has the resolved type (`Awaited<T>`), `e` in `{:catch e}` is `any`

## `{#snippet}` and `{@render}`

```text
{#snippet name(param: Type, …)}
  …
{/snippet}

{@render name(value, …)}
```

- `{#snippet}` names a piece of markup so it can be used like a function, any number of times. Nothing appears where it is written
- `{@render name(…)}` draws it in that place. Parameters take types as in TypeScript
- Write `{#snippet}` at the top level of the file (outside other blocks and elements)

```wf live
<script lang="ts">
  let users = $state([
    { name: "Ada", role: "admin" },
    { name: "Grace", role: "editor" },
    { name: "Linus", role: "viewer" },
  ])
</script>

{#snippet badge(role: string)}
  <span style="padding: 0 6px; border-radius: 6px; background: {role === 'admin' ? '#fde68a' : '#e5e7eb'}">{role}</span>
{/snippet}

<ul>
  {#each users as u (u.name)}
    <li>{u.name} {@render badge(u.role)}</li>
  {/each}
</ul>
<button onclick={() => (users[0].role = users[0].role === "admin" ? "viewer" : "admin")}>Switch Ada's role</button>
```

### Passing markup to components (`children` and named snippets)

What is written between a component's tags reaches the component as a snippet called `children`. Named snippets are passed as ordinary props.

```wf
<!-- Card.wf -->
<script lang="ts">
  let { title, children, footer }: {
    title: string
    children?: Snippet
    footer?: Snippet<[number]>
  } = $props()
</script>

<section class="card">
  <h2>{title}</h2>
  {@render children?.()}
  {@render footer?.(3)}
</section>
```

```wf
<!-- Where it is used -->
<script lang="ts">
  import Card from "./Card.wf"
</script>

{#snippet foot(count: number)}
  <small>{count} items</small>
{/snippet}

<Card title="News" footer={foot}>
  <p>This content becomes children</p>
</Card>
```

- The type is `Snippet` (no parameters) or `Snippet<[number]>` (the parameter types as a tuple)
- For snippets that may not be passed, use `?:` and call them with `?.`: `{@render children?.()}`
- This replaces Svelte's `<slot>` (`<slot>` is WF501)

## Blocks Wingfold does not have

These come from other frameworks and do not exist in Wingfold. They are errors (WF001) that say what to write instead.

| Syntax | Instead |
|---|---|
| `{@html string}` | HTML strings cannot be inserted; build it with elements |
| `{@const x = …}` | make the value with `$derived` or a function in `<script>` |
| `{#key value}` | show it again with `{#if}`, or use the key of `{#each}` |
| `{@debug x}` | `$effect(() => console.log(x))` |

See also: [Template Syntax](/docs/template-syntax), [Runes](/docs/runes), [API Cheat Sheet](/docs/api)
