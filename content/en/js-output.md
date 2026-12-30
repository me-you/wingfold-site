---
description: What the JS output looks like, and what it cannot do yet.
---

This page is about the JS that **tracks dependencies at run time** (dynamic JS). `--dynamic-js` emits it, and the automatic choice uses it for components without lists of records and for components whose JS functions rewrite arrays. It is also the baseline for comparing with WASM.

**Static JS**, the automatic choice for lists of records, decides at build time which value depends on which and in what order they update, and does not track dependencies at run time ([Choosing the Output](/docs/choosing-output)). The template side (cloning `<template>`, event delegation, keyed `{#each}` below) is the same in both.

```js
// Counter.wf compiled (excerpt)
const $t0 = $.template("<button><!>: <!></button>…");
export default function Counter($$props) {
  let count = $.state(0);
  let double = $.derived(() => $.get(count) * 2);
  return $b0();
  function $b0() {
    const $f = $t0(), $n = $.nodes($f);
    const $e0 = $.at($n, [0]);
    $.event_doc($e0, "click", () => (() => $.update(count, 1)));
    $.text($.at($n, [0, 2]), () => $.get(count));
    …
  }
}
```

- Reads and writes are rewritten: `count` → `$.get(count)`, `count = v` → `$.set(…)`, `count++` → `$.update(…)`, `list.push(x)` → `$.mutate(list, …)`
- Static HTML is cloned at once from a `<template>`. Effects are set up only for the places that change (no virtual DOM)
- `{...obj}` on an element sets attributes, and its functions named `on…` are handlers that follow the object. What is written later on the element wins (`<button {...props} onclick={…}>`)
- Common events that bubble (`click`, `input`, `keydown`, `pointerdown` and so on) are registered once per type on the document (delegation). All others (`focus`, `load`, `close`, `scroll`, custom events and so on) are registered on the element itself. Either way `event.currentTarget` is the element the handler is written on, and changes are applied synchronously right after the handler
    - A handler registered on the element can run before a delegated one, even one on an element inside it: delegated handlers run when the event reaches the document
    - `load` and `error` of a server-rendered image do not arrive if they happened before hydration. Check `img.complete` in an `$effect` (with `bind:this`)
    - An event caused by the page's own update (`blur` when Chrome moves a focused field, say) is handled right after the update; if the update removed the element, its handler does not run
- `{#each}` reuses rows by key and moves only rows whose position changed
- `<style>` selectors are rewritten to stay inside the component (`:global()` opts out)

## Current limitations

- A component to show later is kept in a plain object, not in `$state`: `lazy.Card = (await import("./Card.wf")).default; ready = true`, then `{#if ready}<lazy.Card />{/if}`
- `$state` of a `.wf.ts` module that a `.ts` module exports again is not seen as state by the components that import it from there: export it again from a `.wf.ts` module
- Dynamic JS tracks dependencies at run time. The static dependencies in the IR are used by static JS and the WASM output
- Names imported from a `.wf.ts` cannot be told apart per file as signals or plain functions, so this is decided at run time
- List changes are recognized by their shape: `todos[i].done = …` and `todos[i] = x` (`i` a number or a variable) affect only that row; `todos.splice(…)`, `push`, `sort` and the like tell `{#each}` only about the order, and only rows whose content changed are redrawn. Other in-place changes redraw every row of the list
- Text and attributes in a row have no effect of their own: the list writes them when the row changes. When something else they read changes (another `$state`, a function's state), every row is written again; a comparison with a row's value (`selected === row.id`) updates only the two rows involved
- Changes through names that point to elements are treated as list changes too: `todos.forEach(t => { t.done = true })` (and callbacks of `map`, `filter`, `find`, `some`, `every`, `reduce` and so on), `for (const t of todos) t.done = true`, `const t = todos.find(…); t.done = true` (and names taken with `todos[i]`, `filter`, `slice` and so on). Which row changed is unknown, so every row of the list is redrawn
- Passing an element to a function that changes it there (`t.done = …` inside `toggle(t)`) is not detected. Write it as `todos[i]…` in that function, or assign a new array
- `{#snippet}` can only be at the top level of a file. `bind:` takes only a variable name
- `$derived.heavy` computes expressions that qualify in a Web Worker; others are computed on the main thread and applied on the next task ([Web Workers](/docs/workers))
