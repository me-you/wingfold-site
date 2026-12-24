---
description: wingfold check --types checks .wf files with your project's own TypeScript and reports errors at their place in the .wf file.
---

Each `.wf` is turned into TypeScript for type checking (a shadow file) and checked with **the project's own tsc**; errors are mapped back to `.wf` lines and columns. TypeScript 7 (native) and 5.9 are both tested: they report the same mistakes at the same positions (the code of an error can differ).

In a Kit app it first writes the generated files (`app/$api.ts`, `$env.ts`, `$env.server.ts`, `$i18n.ts`), so a new or cloned app is checked without a build. Environment variables need no values for it. A mistake in `app/wf.json` is reported as an error ([KIT](/docs/errors#kit)). With a Rust server, `$api.ts` and `$types.ts` come from `cargo build`.

```text
types-fixtures/Bad.wf:11:7: error[TS2322]: Type 'number' is not assignable to type 'string'.
    11 | <Card title={count} />
       |       ^
```

- The shadow file: `<script host>` and `<script>` as they are, then the template as one function. Template expressions become TypeScript statements in the template's scope (an `{#each}` item is a `for…of` variable, a snippet's parameters are function parameters)
- What is typed:
    - every template expression (unknown names, calls with the wrong types)
    - events: `e` in `onclick={(e) => …}` is a `PointerEvent`, in `onkeydown` a `KeyboardEvent` (as the DOM types of TypeScript 5.9 and later say)
    - component props: `<Card title={count} />` with the wrong type, a required prop left out, a prop that does not exist
    - `bind:value={x}`: whether it can be assigned (a `const` or an expression is an error)
    - `bind:this={el}`: whether the element's type (from `HTMLElementTagNameMap`; `SVGElementTagNameMap` for SVG) fits `el`
- Positions: copied expressions map character by character; the helper code around them maps to the element that produced it. tsc columns are in UTF-16 units, so lines with non-ASCII text still get the right position
- Where tsc comes from: `--tsc`, or `node_modules/.bin/tsc` searched upward from the root, or `tsc` on the PATH. TypeScript 7 has no API callable from JS, so tsc runs as a command and its output is read
- Shadow files go to `<root>/.wf/types/` at the same relative path, as `X.wf.ts`. `import X from "./X.wf"` finds them through TypeScript's normal resolution. `rootDirs` overlays them on the source directories, so relative imports of other `.ts` and `.wf.ts` files point to the originals
- A `tsconfig.json` in the project is extended (only the settings needed are overridden)
- The types of the runes and the like are in `packages/runtime/src/wf-env.d.ts` (`$state`, `$derived`, `$props`, `i32`, `Snippet`, `Component`). They are built into the `wingfold` command, and editors can load them as `@wingfold/runtime/env`

**Using components from `.ts` (`--emit-dts`)**: writes `<Name>.d.wf.ts` (a default export typed with the props) next to each component. With `allowArbitraryExtensions`, TypeScript reads the type of `import Card from "./Card.wf"` from this file, so props get completion and type checking when components are used from `.ts`.

```ts
// Card.d.wf.ts (generated)
/// <reference types="@wingfold/runtime/env" />
declare const _default: Component<{ title: string; size?: i32; }>;
export default _default;
```
