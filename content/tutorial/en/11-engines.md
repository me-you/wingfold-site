---
title: JS or WebAssembly
chapter: The compiler
---

Wingfold chooses how each component runs. With **auto** (the default), a component with just a few values, like the one in this step, gets dynamic JS, which tracks dependencies at run time and is the smallest output. Components that hold a list of records get static JS whose update order is fixed at compile time, and components with heavy work such as sorting an array get WebAssembly.

Typed numbers help the compiler. `$state<i32>(20)` is a 32-bit integer, which WebAssembly handles directly:

```wf
let n = $state<i32>(20)
let total = $derived(n * (n + 1) / 2)
```

## Try it

- Switch the engine above the editor to **WebAssembly** and open the **WASM** tab to see the generated WebAssembly text.
- Switch back to **auto** and read the status line: it says which engine the compiler chose.
- Open the **Server** tab: the same component compiled for server rendering is just string concatenation.
