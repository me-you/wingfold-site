---
description: wingfold convert rewrites Vue and React components as .wf files, once.
---

Rewrites Vue SFCs (`.vue`) and React function components (`.jsx`, `.tsx`) as Wingfold components (`.wf`). It is **a one-time conversion**: the result becomes your app's own code (later versions of the original library are not followed, as with shadcn/ui). It is part of the `wingfold` command (written in Rust; no Node.js or extra packages needed).

```sh
wingfold convert src/components --out app/lib/converted  # a whole folder (without --out, next to the originals)
wingfold convert Button.vue Card.tsx --json              # results in the shape of wingfold check --json
```

- After writing, it formats with `wingfold fmt` and checks with `wingfold check` (in the same process), and reports the conversion together with the check results (exit code 1 on errors)
- Speed: about 0.01 s per file, about 0.3 s for 700 files (formatting and checking included)
- What cannot be converted is reported with its place and a fix:
  - **WF701 (warning)**: converted to something close but not identical; check it (e.g. `watch` → `$effect`)
  - **WF702 (error)**: cannot convert; left as a TODO comment (e.g. render functions, custom directives, `v-html`, class components, custom hooks)
  - **WF703 (warning)**: CSS (scss, CSS modules, `:deep()`, imports of CSS files)
  - **WF704 (warning)**: imports with no Wingfold counterpart (vue-router, pinia, react-query, …)
- Pass the `--json` output to an AI agent to have it fix the rest

**Vue** (`<script setup>`, and the basics of the Options API: `props`, `emits`, `data`, `computed`, `methods`, `watch`, `mounted`, `unmounted`)

| Vue | Wingfold |
|---|---|
| `defineProps` / `withDefaults` / destructuring defaults | `let { a, b = 1 }: { … } = $props()` |
| `defineEmits` and `emit("change", v)` | a callback prop `onchange` and `onchange?.(v)` |
| `defineModel()` | a `modelValue` prop and `onupdatemodelvalue` |
| `ref` / `reactive` (`.value` removed) | `$state` |
| `computed` | `$derived` |
| `watchEffect` | `$effect` |
| `watch(src, cb)` | `$effect` that skips its first run (WF701) |
| `onMounted` / `onUnmounted` | `$effect` (WF701) / `$effect` returning a cleanup |
| `provide` / `inject` | `$context.set` / `$context.get` |
| `{{ x }}`, `v-if` / `v-else-if` / `v-else`, `v-for` | `{x}`, `{#if}`, `{#each … (key)}` |
| `:attr`, `v-bind="obj"`, `@click` (modifiers such as `.prevent` go into code) | `attr={…}`, `{...obj}`, `onclick={…}` |
| `v-model` (elements) / `v-model` on components | `bind:value`, `bind:checked` / a prop and a callback |
| `:class="{ a: x }"`, `:style="{ … }"`, `v-show` | `class:a={x}`, `style="…"`, toggling `display` |
| `<slot name="x" :item="i">`, `<template #x="{ item }">` | `{@render x?.({ item: i })}`, a top-level `{#snippet}` passed as a prop |
| `ref="el"` | `bind:this={el}` |
| `<style scoped>` (`:deep()` becomes `:global()`) | `<style>` |

**React** (function components, within a limited range)

| React | Wingfold |
|---|---|
| component parameters (destructuring, `props.x`) | `$props()` |
| `useState` with `setX(v)` / `setX(p => …)` | `$state` with `x = v` / `x = …` |
| `useReducer` | `$state` and a dispatch function |
| `useMemo` / `useCallback` | `$derived` / a plain function |
| values computed from state or props (`const total = …`) | `$derived` |
| `useRef` on an element / otherwise | `$state` and `bind:this` / a `{ current }` box |
| `useEffect` / `useLayoutEffect` | `$effect` (WF701 when the dependencies behave differently) |
| `useContext` / `<Ctx.Provider value>` | `$context.get` / `$context.set` |
| early `return` | `{#if}{:else}` |
| `cond && <X/>`, `c ? <A/> : <B/>`, `list.map(x => <li key>)` | `{#if}`, `{#each … (key)}` |
| `className`, `htmlFor`, `onClick`, `style={{ fontSize: 12 }}` | `class`, `for`, `onclick`, `style="font-size: 12px"` |
| `value` with `onChange={e => setX(e.target.value)}` | `bind:value={x}` |
| `{children}`, props typed `ReactNode` | `{@render children?.()}` |
| props that take JSX (`icon={<I/>}`), render props | a top-level `{#snippet}` passed as a prop |
| types such as `React.ReactNode` and `React.FormEvent` | types such as `Snippet` and `Event` |

Not converted: class components, custom hooks (turn them into functions in a `.wf.ts`), HOCs, `forwardRef` refs, `cloneElement` and `Children`, portals, `dangerouslySetInnerHTML`, variables holding JSX, CSS-in-JS.
