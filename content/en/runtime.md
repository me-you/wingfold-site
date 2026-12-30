---
description: "The functions of @wingfold/runtime (mount, mount_props, hydrate, state, get, set, effect, untrack, flush): parameters, return values, behavior and examples."
---

`@wingfold/runtime` holds the functions that run built components from JavaScript. Inside `.wf` files you use runes such as `$state`, so you rarely call these directly. They are for putting components into a page or another framework, and for working with state outside components.

```js
import { mount, mount_props, hydrate, state, get, set, effect, untrack, flush } from "@wingfold/runtime";
```

The runtime has several entry points, and an app loads only what its components use. The compiler writes the imports, so bundlers need no settings (for an import map, see [Bundlers and Plain Pages](/docs/bundlers)).

| Entry | What it holds |
|---|---|
| `@wingfold/runtime` | dependency tracking, DOM updates, blocks, hydration (the functions on this page) |
| `@wingfold/runtime/engine` | what static JS and WebAssembly components use |
| `@wingfold/runtime/engine-worker` | what `<script worker>` components use |
| `@wingfold/runtime/heavy` | what `$derived.heavy` uses |
| `@wingfold/runtime/spa`, `/spa/testing` | the [SPA router](/docs/spa-router), and test helpers that set the current route without a router |
| `@wingfold/runtime/testing` | `render`, which mounts a component in a [test](/docs/testing) |
| `@wingfold/runtime/server` | [server rendering](/docs/server-rendering) of components built with `wingfold build --ssr` |
| `@wingfold/runtime/react`, `/vue` | React and Vue components inside Wingfold ([npm libraries](/docs/npm-libraries)) |

| Function | What it does |
|---|---|
| [`mount`](#mount) | draws a component inside an element |
| [`mount_props`](#mountprops) | draws one with props passed as functions (changeable from outside) |
| [`hydrate`, `hydrate_props`](#hydrate-hydrateprops) | takes over HTML rendered on the server |
| [`state`, `get`, `set`](#state-get-set) | make, read and write a signal (a value that changes) |
| [`effect`](#effect) | runs a function again whenever the signals it read change |
| [`untrack`](#untrack) | reads without making a dependency |
| [`flush`](#flush) | applies pending updates now |

## `mount`

```ts
mount(Component, target: Element, props?: Record<string, unknown>): { destroy(): void }
```

- Adds the component **at the end** of `target`. Nothing inside is removed (to replace placeholder content, clear it first: `target.textContent = ""`)
- `props` is a plain object; changing the object later does not change what is shown (use `mount_props` for that)
- `destroy()` removes it: the nodes go and `$effect` cleanups run

```js
import { mount } from "@wingfold/runtime";
import Greet from "./dist-wf/Greet.js";

const app = mount(Greet, document.getElementById("greet"), { name: "Ada" });
// …
app.destroy();
```

## `mount_props`

```ts
mount_props(Component, target: Element, props: Record<string, () => unknown>): { destroy(): void }
```

- Like `mount`, but each prop is a **function that returns the value**
- When the function reads a signal, `set`ting that signal updates only the parts that use the prop
- A prop that never changes is a function returning a constant: `title: () => "Docs"`. A function prop (a callback) is a function returning the function: `onpick: () => (id) => …`

```js
import { mount_props, state, get, set } from "@wingfold/runtime";
import Greet from "./dist-wf/Greet.js";

const name = state("Ada");
mount_props(Greet, document.getElementById("greet"), {
  name: () => get(name),
  onpick: () => (n) => console.log("picked", n),
});

set(name, "Grace"); // only the name becomes "Grace"
```

## `hydrate`, `hydrate_props`

```ts
hydrate(Component, target: Element, props?: Record<string, unknown>): { destroy(): void }
hydrate_props(Component, target: Element, props: Record<string, () => unknown>): { destroy(): void }
```

- Uses the HTML rendered on the server (the part between `<!--[-->` and `<!--]-->`) without recreating it, and connects events and updates
- Pass the same props as on the server; otherwise what is shown does not match
- `hydrate` and `hydrate_props` differ as `mount` and `mount_props` do
- For the server side see [Server Rendering](/docs/server-rendering). With Kit, Kit calls these for you

## `state`, `get`, `set`

```ts
state<T>(value: T): Signal<T>
get<T>(signal: Signal<T>): T
set<T>(signal: Signal<T>, value: T): T
```

- `state(v)` makes a signal, `get(s)` reads it, `set(s, v)` writes it. `$state` in `.wf` files compiles to these
- A signal read with `get` in an `effect` or a component updates whatever read it when it is `set`
- Updates are batched: however often `set` is called, the screen updates once, in the next microtask
- A `$state` exported from a `.wf.ts` module is a signal to plain JS: read it as `get(counter).count`, and change it through functions the module exports

```js
import { state, get, set, effect } from "@wingfold/runtime";

const count = state(0);
effect(() => console.log("count =", get(count)));   // "count = 0" right away

set(count, 1);
set(count, 2);   // "count = 2" once, in the next microtask
```

## `effect`

```ts
effect(fn: () => void | (() => void)): void
```

- Runs `fn` once right away, and again whenever a signal it read with `get` changes
- When `fn` returns a function, that function is called as the cleanup before the next run
- An `effect` called outside components runs for as long as the page is there. Inside components use `$effect` (it stops when the component goes away)

## `untrack`

```ts
untrack<T>(fn: () => T): T
```

- Signals read inside `fn` do not become dependencies of the running `effect`. Returns what `fn` returns
- For values whose changes should not cause a new run, but whose latest value should be used when it runs

```js
effect(() => {
  const q = get(query);                       // runs again when query changes
  const page = untrack(() => get(pageSize));  // not when pageSize changes
  search(q, page);
});
```

## `flush`

```ts
flush(): void
```

- Applies pending updates now, without waiting for the microtask
- For measuring the DOM right after `set`, or checking what is shown in tests

```js
set(items, [...get(items), next]);
flush();
list.lastElementChild.scrollIntoView();   // the new row is already in the DOM
```

## Other modules

| Module | Contents | More |
|---|---|---|
| `@wingfold/runtime/server` | server rendering (used by `--ssr` output) | [Server Rendering](/docs/server-rendering) |
| `@wingfold/runtime/spa` | `createRouter`, `lazy`, `route()`, `isActive()`, `navigate()` | [SPA Router](/docs/spa-router) |
| `@wingfold/runtime/router` | Kit's router: `navigate(href)`, `refresh()` | [Layouts & Navigation](/docs/routing) |
| `@wingfold/runtime/react`, `/vue` | React and Vue components inside components | [Using npm Libraries](/docs/npm-libraries) |
| `@wingfold/runtime/table` | TanStack Table | [Using npm Libraries](/docs/npm-libraries) |

See also: [Using from JavaScript](/docs/using-from-js), [Runes](/docs/runes), [API Cheat Sheet](/docs/api)
