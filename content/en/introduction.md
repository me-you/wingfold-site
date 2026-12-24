---
description: Wingfold is a web framework where you write components and the compiler generates the code that updates the screen. Start with one component, grow into a full-stack app.
---

Wingfold is a web framework where you write components and the compiler generates the code that updates the screen.

There is no virtual DOM: when state changes, only the DOM nodes that need it are updated directly. No virtual DOM tree of the whole screen is built and compared (only reordering a keyed list matches its rows, within that list). The compiler chooses between JavaScript and WebAssembly per component.

You can add a single component to an existing HTML page or build an SPA. When you need server rendering, routes from files, APIs, forms or sessions, add Wingfold Kit, with the server in TypeScript or Rust. Start small and add only what you need: that is the idea behind Wingfold.

## What you want to build, and what to use

| What you want to build | What to use | Kit |
|---|---|---|
| A counter or the like on an existing page | components | not needed |
| Part of a Laravel or Rails screen | components | not needed |
| Part of a React or Vue app | components inside the app | not needed |
| An SPA | the SPA router (`@wingfold/runtime/spa`) | not needed |
| Server rendering on your own server | `wingfold build --ssr` | not needed |
| A full-stack app with routes from files | Wingfold Kit | needed |
| A full-stack app with the server in Rust | Wingfold Kit + Rust | needed |

See [Adding to Your App](/docs/setup) and [Quick Start](/docs/quick-start).

## Three ways to run, chosen by the compiler

Usually you set nothing. The compiler picks one of these three for each component; `wingfold build` prints the choice and the reason (for example `auto → WASM (sorts an array)`).

| Engine | When | How it works |
|---|---|---|
| Dynamic JavaScript | components with just a few values (a counter, a form, a toggle) | dependencies are tracked at run time; the smallest output |
| Static JavaScript | components that hold a list of records (an array whose element type is declared with `interface`) | which value depends on which, and the order of updates, are fixed at compile time; only the rows that changed are rewritten, directly |
| WebAssembly | sorting an array, a `$derived` that walks an array on every change, or a chain of 32 or more `$derived` values | that computation runs in WebAssembly |

- For a component with a few values, dedicated code is hardly faster and only adds bytes, so the compiler picks dynamic JavaScript, the smallest output
- A component with a list whose JavaScript functions rewrite the array directly gets dynamic JavaScript too
- "Static" in static JavaScript does not mean the screen never changes; state changes as usual. What is static is the order of updates, decided at compile time

Whichever engine is chosen, you write the component the same way and the screen behaves the same.

```ts
let price = $state(100)
let quantity = $state(2)
let subtotal = $derived(price * quantity)
let tax = $derived(subtotal * 0.1)
let total = $derived(subtotal + tax)
```

```text
price ─────┐
           ├── subtotal ──┬── total
quantity ──┘              │     ▲
                          └─ tax┘
```

When `quantity` changes, only `subtotal`, `tax` and `total`, which depend on it, are computed again, and only the DOM nodes that show them are rewritten. Values and DOM nodes that depend on neither `price` nor `quantity` are left alone. This example has just a few values, so it gets dynamic JavaScript, which follows the dependencies at run time. Static JavaScript and WebAssembly fix the order `subtotal` → `tax` → `total` at compile time, so dependencies are not looked up again while the app runs.

Even when WebAssembly is chosen, the component does not become WebAssembly as a whole. JavaScript receives browser events, updates the DOM, and talks to browser APIs and other libraries. The work inside event handlers (the `count++` of `onclick={() => count++}`), state updates and derived values run in WebAssembly where the compiler can convert them.

```text
                 App.wf
                    │
          the Wingfold compiler
                    │
          ┌─────────┴─────────┐
          │                   │
     JavaScript          WebAssembly
     receiving events    state updates
     DOM updates         numeric work
     browser APIs        array work
     other libraries     derived values
          │                   │
          └─────────┬─────────┘
                    │
              the browser DOM
```

See [Choosing the Output](/docs/choosing-output). To move heavy computation off the main thread into another thread, see [Web Workers](/docs/workers).

## Why Wingfold

- **Fast by default**: work that can be done at build time is done at build time. When the server's HTML matches what the browser would draw, hydration keeps those elements (when it does not, the component is drawn again). A page's CSS is inlined in the first response when it is small, and served as a file when it is large.
- **Small output**: the code is limited to what a component needs, and unused CSS rules are removed for the whole app.
- **Typed end to end**: type checking covers `.wf` files, routes, environment variables, i18n messages and the API client.
- **Friendly to tools and AI**: errors come with codes and fixes, `wingfold check --json` reports them as JSON, and `llms.txt` gives AI assistants the syntax and the API.
- **Runs everywhere**: Kit has native adapters for Bun, Node.js, Deno and Cloudflare Workers, and also deploys to Vercel and Netlify.

## Where to go next

- [Features](/docs/features): everything Wingfold can do, at a glance
- [Adding to Your App](/docs/setup): add components to a page or an app you already have
- [Quick Start](/docs/quick-start): create a full-stack app with Kit and run it
- [Components](/docs/components): how `.wf` files are written
- [Kit](/docs/kit): pages, data and APIs
- [Examples](/examples): small components to read and copy
