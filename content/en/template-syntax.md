---
description: How to put values in markup, and how attributes, events, class toggles and bind: are written and behave.
---

The markup of a `.wf` file is HTML with TypeScript expressions in `{…}`. This page covers elements and attributes. For conditions and lists see [Blocks](/docs/blocks); for `$state` and friends see [Runes](/docs/runes).

| Syntax | What it does |
|---|---|
| [`{expression}`](#text) | shows a value as text |
| [`attr={expr}`, `"a {b}"`, `{name}`, `{...obj}`](#attributes) | sets attributes |
| [`onclick={fn}`](#events) | handles events |
| [`class:name={cond}`](#class-toggles) | adds and removes a class |
| [`bind:value`, `bind:checked`, `bind:this`](#bind) | ties inputs and elements to variables |
| [`<Comp a={…} />`](#using-components) | places a component and passes props |

## Text

```wf live
<script lang="ts">
  let name = $state("Ada")
  let items = $state(["apple", "orange"])
</script>

<input bind:value={name} />
<p>Hello, {name.toUpperCase()} ({name.length} characters)</p>
<p>{items.length} items: {items.join(", ")}</p>
```

- `{expression}` shows the value as text. `<` and the like stay text; nothing is parsed as HTML
- `null` and `undefined` show nothing
- When a value the expression reads (a `$state`, …) changes, only that text changes. When an element's only child is one `{expression}`, its `textContent` is set directly

## Attributes

```wf
<img src={url} alt="Photo: {title}" />   <!-- an expression, an expression inside a string -->
<input disabled={busy} />                <!-- false, null and undefined leave the attribute out -->
<a {href}>Link</a>                       <!-- short for href={href} -->
<button {...rest}>OK</button>            <!-- spreads an object's entries as attributes and handlers -->
```

- `attr={expr}` sets the attribute to the value. With `false`, `null` or `undefined` the attribute is left out; with `true` it is set without a value (`disabled`, …)
- `"…{expr}…"` mixes expressions into a string
- `{name}` is short for `name={name}`
- `{...obj}` spreads an object's keys and values as attributes, and functions such as `onclick` as handlers. For the same name, what is written later wins. Common for passing the rest of `$props()` (`...rest`) on to an element
- When a value changes, only that attribute is updated

## Events

```wf live
<script lang="ts">
  let count = $state(0)
  let last = $state("")

  function onKey(e: KeyboardEvent) {
    last = e.key
  }
</script>

<button onclick={() => count++}>Clicks: {count}</button>
<input onkeydown={onKey} placeholder="Press a key" />
<p>Last key: {last}</p>
```

- Pass a function to an attribute named `on` + the event name, all lowercase: `onclick`, `oninput`, `onchange`, `onkeydown`, `onsubmit`, …
- The function receives the event, typed with the DOM type when type checking (`PointerEvent` for `onclick`, `KeyboardEvent` for `onkeydown`)
- Call `preventDefault()` and the like inside the function: `onsubmit={(e) => { e.preventDefault(); save() }}`
- Events that do not bubble, such as `onclose`, `onload` and `onscroll`, and custom events are written the same way
- `event.currentTarget` is the element the handler is written on
- `onload` and `onerror` of a server-rendered image are not called if it finished loading before the page started. Check `img.complete` in an `$effect` (with `bind:this`)
- Svelte's `on:click` is not available (WF502). To let a parent know about something, pass a function as a prop (`onpick={…}`)

## Class toggles

```wf live
<script lang="ts">
  let done = $state(false)
  let active = $state(true)
</script>

<label><input type="checkbox" bind:checked={done} /> done</label>
<label><input type="checkbox" bind:checked={active} /> active</label>

<p class="item" class:done={done} class:active>A sample row</p>

<style>
  .item { padding: 6px 10px; border-radius: 8px; border: 1px solid #ccc }
  .done { text-decoration: line-through; opacity: .6 }
  .active { border-color: #7c3aed; background: #f5f3ff }
</style>
```

- `class:name={condition}` adds the class while the condition is true
- `class:active` is short for `class:active={active}`
- It is merged with `class="…"` into one `class` attribute, so server rendering, hydration and every output give the same result

## `bind:`

`bind:` ties the value of an input (or similar) to a `$state` variable both ways: typing changes the variable, and assigning the variable changes the input.

```wf live
<script lang="ts">
  let name = $state("")
  let agree = $state(false)
  let input = $state<HTMLInputElement | null>(null)
</script>

<input bind:this={input} bind:value={name} placeholder="Name" />
<label><input type="checkbox" bind:checked={agree} /> I agree</label>

<p>Name: {name || "(empty)"}, agreed: {agree ? "yes" : "no"}</p>
<button onclick={() => { name = ""; input?.focus() }}>Clear and focus</button>
```

| Syntax | Tied to |
|---|---|
| `bind:value={x}` | the value of `<input>`, `<textarea>` and `<select>` |
| `bind:checked={x}` | whether a checkbox is checked |
| `bind:this={el}` | the element itself (receive it in `$state<HTMLInputElement \| null>(null)` or similar) |

- `bind:` takes the name of a `$state` variable only. Expressions such as `bind:value={form.name}` are not allowed (WF404); a variable that is not `$state` is WF102
- `bind:this` receives the element when it is drawn and goes back to `null` when the element is removed (by `{#if}`, …). `$effect` runs after drawing, so focus elements and measure them there
- `bind:this` does not work on components (`<Card bind:this>`, WF502) and does nothing in server rendering
- Svelte's `bind:group` does not exist (WF502). Write radio buttons with `checked={…}` and `onchange`

## Using components

```wf
<script lang="ts">
  import Greeting from "./Greeting.wf"
  let who = $state("Ada")
</script>

<Greeting name={who} onpick={(n) => console.log(n)} />
<Greeting {...{ name: "Grace" }} />
```

- Tags that start with a capital letter are components, imported in `<script>`
- Attributes become props, written as on elements (`{name}` and `{...obj}` work too)
- When a value read by a passed expression changes, only the parts that read that prop update (the component is not recreated)
- What is written between the tags is passed as `children` ([`{#snippet}` and `{@render}`](/docs/blocks#snippet-and-render))

## Other things

- `<!-- comments -->` can be written as usual
- `<style>` applies inside the component only. Write the parts that apply to the whole page with `:global(.name)`
- Code in `<script host>` always runs as JavaScript, whatever the output (`fetch`, the DOM, external libraries, …)

See also: [Blocks](/docs/blocks), [Runes](/docs/runes), [Components](/docs/components)
