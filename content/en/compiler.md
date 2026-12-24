---
description: What happens between a .wf file and its JS or WASM: parsing, script analysis, the IR and the outputs.
---

- **Parser**: splits `<script>`, `<script host>`, `<style>` and the markup. Elements, attributes (static / `{expression}` / `"a {b}"` / `bind:` / `{...spread}` / shorthand `{x}`), `{#if}{:else if}{:else}`, `{#each list as item, i (key)}{:else}`, `{#snippet}`, `{@render}`, comments. Errors carry positions
- **Script analysis** (TypeScript parsed with oxc): `$props` / `$state` / `$derived` / `$derived.heavy`, WASM types from type annotations (i32 / f64 / bool / string / structs / arrays), what each function reads and writes, imports from `.wf.ts`
- **IR**:
  - the dependencies of every value are fixed at compile time
  - the template is split into "a static HTML skeleton + the places that change (with node paths)"; `<!>` marks where dynamic content goes
  - when an element's only child is `{expression}`, its `textContent` is updated directly (no insertion point)
  - each element gets the class used for scoped CSS
- **Choosing WASM or JS, and diagnostics**

| Code | Severity | Meaning |
|---|---|---|
| WF001 | error | syntax error in the markup |
| WF002 | error | syntax error in the script |
| WF003 | error | syntax error in a template expression |
| WF101 | error | `$state` or the like used in `<script host>` |
| WF102 | error | `bind:` given something other than a `$state` |
| WF103 / WF104 | error | `$props` / `$state` / `$derived` taken the wrong way (`$state` and `$derived` have to be the value of a variable) |
| WF105 | error | a name the compiler uses itself (`$`, `$engine`, `$t0`, …). Give it another name (`import jQuery from "jquery"`). Names like `$store` are fine |
| WF106 | error | a value exported from `<script>`. Put what other files need in a `.ts` file (`.wf.ts` for `$state` and the like) or in `<script host>` |
| WF201 | warning | a derived value runs in JS (with the reason) |
| WF202 | warning | a `<script>` function runs in JS (with the reason) |
| WF203 | warning | a `<script host>` function could run in WASM |
| WF204 | warning | a type WASM cannot represent, so the value runs in JS |

- WF201–204 are shown only with `wingfold check --perf` (or `--explain`) and never stop the build
| WF301 | warning | `{#each}` without a key |
| WF401–405 | error | conversion errors and unsupported syntax in the JS output |
| WF406 | error | a `<script worker>` component cannot run in a Worker |
| WF501 | error | Svelte elements (`<slot>`, `<svelte:head>`, `<svelte:window>`, …) |
| WF502 | error | Svelte directives (`on:`, `style:`, `transition:`, `use:`, `let:`, `bind:group`, …; `bind:this` on a component) |
| WF503 | error | Svelte runes and syntax (`export let`, `$:`, `$bindable`, `$derived.by`, `$inspect`, imports from `svelte`, …) |

WF501–503 keep code written from memory of Svelte (by people or AI) from compiling without errors into something that does not work (`on:click` would become an event nobody fires, `style:color` a plain attribute, `$bindable` undefined at run time). Each gives the Wingfold way in `help`. `{@html}`, `{@const}` and `{#key}` are syntax errors (WF001) with a fix attached.

**`wingfold check --json`** prints the diagnostics as one JSON object on stdout (for AI agents and tools: `file`, `line`, `column`, `endLine`, `endColumn`, `severity`, `code`, `message`, `help`, `source` (`wf` / `ts`)). Works together with `--types`. Exit code 1 when there are errors.
