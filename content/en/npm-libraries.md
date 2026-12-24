---
description: Use npm packages in the browser, and components from other frameworks as islands or headless libraries.
---

Components and libraries `wingfold convert` cannot rewrite can be used as they are.

**npm packages in the browser**: what browser code (components, `.wf.ts`, `.ts`) imports with `import … from "package"` is copied by `wingfold kit build` from `node_modules` to `/_wf/npm/…`, and the import is rewritten to that URL (`crates/wingfold_kit/src/npm.rs`).

- Files are placed as they are, not bundled. Like other files, they are minified, compressed and given hashed names (cached for a year)
- Resolution follows Node: `exports` (conditions `browser`, `import`, `module`, `default` and `production` / `development`; the first match in the order written), otherwise `browser`, `module`, `main`
- ES modules stay as they are. CommonJS (React and the like) is wrapped as an ES module: names exported with `exports.x = …` and the like become named exports, and `export default` is `module.exports`
- `process.env.NODE_ENV` is replaced with `"production"` (`"development"` under `wingfold kit dev`), and `require`s on the side of an `if` that is never taken are not loaded (only React's production build goes in)
- Server code keeps loading packages from `node_modules` directly through Node and the like

**Islands (React and Vue components inside Wingfold components)**: `@wingfold/runtime/react` and `@wingfold/runtime/vue`. Called inside `$effect`, they render again with new props whenever a value read there changes (state inside React or Vue is kept), and clean up when the Wingfold component goes away. Rendered only in the browser (the server sends an empty element).

```svelte
<script lang="ts">
  import { react } from "@wingfold/runtime/react";
  import Chart from "./Chart.tsx";            // the app's own .tsx / .jsx, or components from npm

  let { points } = $props();
  let picked = $state(0);
  let el = $state<HTMLElement | null>(null);
  $effect(() => react(el, Chart, { points, onPick: (n: number) => (picked = n) }));
</script>

<div bind:this={el}></div>
```

- `wingfold kit build` transforms the JSX of the app's `.tsx` and `.jsx` (React's automatic runtime, `react/jsx-runtime`). `.vue` files are not made into islands; rewrite them with `wingfold convert` (`@wingfold/runtime/vue` is for prebuilt Vue components)
- Pages with islands also load React (about 60 KB with brotli) or Vue (about 40 KB). A bridge until everything is rewritten

**Headless libraries**: libraries with state and logic but no rendering (such as `@tanstack/table-core` of TanStack Table) work from Wingfold's `$state`. `@wingfold/runtime/table` connects TanStack Table. Options are read through their getters, so markup that reads the table renders again when `rows` or `state` change. It renders on the server too (the table is in the first HTML).

```svelte
<script lang="ts">
  import { createTable, getCoreRowModel, getSortedRowModel, flexRender } from "@wingfold/runtime/table";

  let { rows } = $props();
  let state = $state({});
  const table = createTable({
    get data() { return rows },
    columns,
    get state() { return state },
    onStateChange: (u: any) => (state = typeof u === "function" ? u(table.getState()) : u),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
</script>

{#each table.getRowModel().rows as row (row.id)}
  <tr>{#each row.getVisibleCells() as cell (cell.id)}<td>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>{/each}</tr>
{/each}
```

- Needs `npm i react react-dom`, `npm i vue` or `npm i @tanstack/table-core` (only what you use). Types work with `@types/react` and the like installed
- A Rust server renders table components too, up to the first HTML (headers, rows, cells, the initial sorting, pages and hidden columns; column groups and a first state with filters are WF601). Current limitation: `wingfold kit dev` places npm files again on every save (60–80 ms for the whole build in the island and table examples)
