---
description: Mount and remove components from JavaScript, update their props from outside, receive callbacks, share state through .wf.ts modules, and use Wingfold inside React or Vue apps.
---

Everything here works the same with or without a bundler. The examples import the built files (`dist-wf/…`, see [Adding to Your App](/docs/setup)).

## mount and destroy

```js
import { mount } from "@wingfold/runtime";
import Greet from "../dist-wf/Greet.js";

const target = document.getElementById("greet");
const app = mount(Greet, target, { name: "Ada" });

// Removing it: its nodes go, its $effect cleanups run, onDestroy callbacks run.
app.destroy();
```

- The component is added **after** whatever `target` already holds. Clear it first (`target.textContent = ""`) if you are replacing placeholder content
- `props` is read when the component reads a prop. With a plain object, changing the object later does not update the view: use getters (next section) or mount again

## Changing props from outside

`mount_props` takes each prop as a function. When the function reads a signal, the component updates when the signal changes.

```js
import { mount_props, state, get, set } from "@wingfold/runtime";
import Greet from "../dist-wf/Greet.js";

const name = state("Ada");

mount_props(Greet, document.getElementById("greet"), {
  name: () => get(name),
});

set(name, "Grace"); // the <p> becomes "Hello, Grace!" (nothing else is redrawn)
```

- `state(v)` makes a signal, `get(s)` reads it, `set(s, v)` writes it. These are what `$state` compiles to
- Updates are applied together in a microtask after the change (several `set` calls make one update). `flush()` applies them at once, for example before measuring the DOM
- A prop that never changes can still be a getter returning a constant: `title: () => "Docs"`

## Callbacks (events out of a component)

A component reports to the outside through function props, the same way a parent component would pass one.

```wf
<!-- src/Greet.wf -->
<script lang="ts">
  let { name, onpick }: { name: string; onpick?: (n: string) => void } = $props()
</script>

<p>Hello, {name}!</p>
<button onclick={() => onpick?.(name)}>pick</button>
```

```js
mount(Greet, el, { name: "Ada", onpick: (n) => console.log("picked", n) });

// with mount_props, the getter returns the function:
mount_props(Greet, el, { name: () => get(name), onpick: () => (n) => console.log("picked", n) });
```

- Wingfold has no `dispatch` or custom events: callbacks are ordinary props, and they are type-checked like other props
- To fire a DOM event that the rest of the page listens to, call `element.dispatchEvent(new CustomEvent(…))` inside the callback or the component

## Shared state in `.wf.ts` modules

A `.wf.ts` module may use runes at the top level. Every component that imports it shares the same state, and plain JavaScript can import it too.

```ts
// src/lib/store.wf.ts
export const counter = $state({ count: 0 });

export function increment() {
  counter.count++;
}
```

```wf
<!-- src/App.wf -->
<script lang="ts">
  import { counter, increment } from "./lib/store.wf.ts"
</script>

<p>count: {counter.count}</p>
<button onclick={increment}>+1</button>
```

```js
// main.js: outside any component
import { mount, effect, get } from "@wingfold/runtime";
import App from "../dist-wf/App.js";
import { counter, increment } from "../dist-wf/lib/store.js";

mount(App, document.getElementById("app"));

increment();                       // the component shows "count: 1"
console.log(get(counter).count);   // 1

effect(() => {
  // runs now and again whenever counter changes (from the component or from here)
  document.title = `count: ${get(counter).count}`;
});
```

- Inside `.wf` and `.wf.ts` files, `counter.count` reads and writes directly. In plain JS the export is the signal itself: read it with `get(counter)` and change it through the functions the module exports (that keeps every write going through the compiled code)
- `effect(fn)` called outside a component runs for the life of the page
- This is also the way to connect Wingfold to code you already have: a store module whose functions your existing code calls, and whose state the components display

## Inside a React or Vue app

A Wingfold component can be one part of an app built with another framework: mount it when the host component appears, destroy it when it goes.

```jsx
// React
import { useEffect, useRef } from "react";
import { mount_props, state, get, set } from "@wingfold/runtime";
import Chart from "../dist-wf/Chart.js";

export function WingfoldChart({ points }) {
  const el = useRef(null);
  const props = useRef(null);
  useEffect(() => {
    props.current = state(points);
    const app = mount_props(Chart, el.current, { points: () => get(props.current) });
    return () => app.destroy();
  }, []);
  useEffect(() => {
    if (props.current) set(props.current, points);
  }, [points]);
  return <div ref={el} />;
}
```

```vue
<!-- Vue -->
<script setup>
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { mount_props, state, get, set } from "@wingfold/runtime";
import Chart from "../dist-wf/Chart.js";

const props = defineProps(["points"]);
const el = ref(null);
const points = state(props.points);
let app;
onMounted(() => (app = mount_props(Chart, el.value, { points: () => get(points) })));
watch(() => props.points, (v) => set(points, v));
onBeforeUnmount(() => app?.destroy());
</script>

<template><div ref="el"></div></template>
```

- The host framework owns the `<div>`; Wingfold owns what is inside it. Do not let both render into the same element
- Prop changes go through a signal, so the Wingfold side updates only what depends on them, without re-mounting
- The other direction (a React or Vue component inside a Wingfold component) is `@wingfold/runtime/react` and `@wingfold/runtime/vue`: see [Using npm Libraries](/docs/npm-libraries)
- To move a whole Vue or React component over to Wingfold instead, see [Coming from Vue & React](/docs/migration)

## Types in the entry file

The built `.js` files carry no type declarations. If the entry file is TypeScript:

- with `"allowJs": true` in `tsconfig.json`, `import App from "../dist-wf/App.js"` type-checks (the props are not checked at the `mount` call)
- the components themselves, and their use from other components, are fully checked by `wingfold check src --types` ([Type Checking](/docs/type-checking))

## Runtime functions used on this page

| Function | What it does |
|---|---|
| `mount(Component, target, props?)` | adds the component to `target`; returns `{ destroy() }` |
| `mount_props(Component, target, getters)` | the same, with each prop as a function (props then follow the signals they read) |
| `hydrate(Component, target, props?)` / `hydrate_props(…)` | takes over HTML rendered on the server ([Server Rendering](/docs/server-rendering)) |
| `state(v)`, `get(s)`, `set(s, v)` | a signal: make, read, write |
| `effect(fn)` | runs `fn` now and whenever a signal it read changes; `fn` may return a cleanup |
| `untrack(fn)` | reads signals inside `fn` without depending on them |
| `flush()` | applies pending updates now (otherwise they run in a microtask after the change) |
