---
description: Diagnostics, completion and formatting for .wf files in VS Code and any editor that speaks LSP.
---

## Editor support (language server and VS Code extension)

The language server in `packages/lsp` gives editors these features for `.wf` files (it speaks LSP, so editors other than VS Code can use it too).

- **Diagnostics**: Wingfold's own warnings (WF…) and TypeScript errors at their place in the `.wf`, following unsaved edits
- **Hover**: types of template expressions and of script variables and functions (`e` in `onclick={(e) => …}` has a DOM type such as `PointerEvent`)
- **Completion**: inside template expressions too, while typing (`toUpperCase` and so on right after `{title.`)
- **Go to definition**: another `.wf` (from `<Card>` to Card.wf) or a `.ts` file (from `data.title` to the field of the interface in `+page.ts`)
- **Find references**: across every `.wf` and `.ts` in the workspace (files that are not open included)
- **Rename**: variables, functions, props, interface fields and more, across `.wf` and `.ts`
  - Renaming a prop also renames the attribute where the component is used (`name` in `<Greeting name=…>`). A destructuring shorthand keeps the local name and becomes `{ who: name }` (as TypeScript does)
  - Renaming is not offered on markup text (`prepareRename` returns nothing)
- **CSS** (inside `<style>`): completion of properties and values, hover, checks such as unknown properties. Typing `.` in a selector offers the class names the template uses (the static part of `class="…"` and `class:name`)
- **Class name completion** (inside `class="…"` in the markup): offers the classes defined in `<style>`
- **From attributes where a component is used**: on `name` of `<Greeting name={…}>`, hover (the prop's type), go to definition (the prop's type in the component), find references and rename work. Renaming gives the same result as renaming from inside the component
- **`<style>` classes and where they are used**: find references on a selector's class leads to `class="…"` and `class:name` in the markup; go to definition on a markup class leads to its selector. Classes can be renamed too (CSS is per component, so it stays inside the file). A shorthand such as `class:loud` that doubles as a variable name becomes `class:strong={loud}` so it keeps reading the same variable
- **Formatting**: the markup is re-indented with `wingfold fmt` (below), `<script>` with TypeScript's formatter, `<style>` with the CSS language service's formatter. `<script>` and `<style>` keep the indentation they were written with (when the editor asks for tabs, one level is one tab). The markup is left alone when there is a syntax error
- **Renaming and moving files**: renaming a `.wf` or moving it to another folder (whole folders too) rewrites the `import`s that load it (in `.wf` `<script>`s and in `.ts`). The moved component's own relative imports are fixed for the new location. Quotes, an omitted `.ts` and an omitted `/index` stay as they were. Renaming a `.ts` fixes only the `.wf` files that load it (VS Code's TypeScript fixes `.ts` files, so nothing is rewritten twice). The edits are returned before the rename through LSP's `workspace/willRenameFiles`

## Formatting markup (`wingfold fmt`)

```sh
wingfold fmt src             # formats the .wf files under src in place
wingfold fmt --check src     # lists files that need formatting (exit code 1 if any; for CI)
wingfold fmt --indent 4 src  # indents with 4 spaces (default 2); --tabs for tabs
wingfold fmt --stdin < A.wf  # formats stdin to stdout (for editors)
```

The depth of each line comes from the syntax tree, and **only the indentation at the start of lines** changes (lines are never joined or split), so formatting never changes the meaning.

- Children of elements and the bodies of `{#if}`, `{#each}`, `{#await}` and `{#snippet}` go one level deeper. `{:else}`, `{:then}`, `{/if}` and the like align with the line that opened the block
- Attributes written one per line go one level deeper; a line holding only `>` or `/>` aligns with the tag
- A multi-line expression (`onclick={() => { … }}`) moves as a whole by as much as its first line moved (its inner relative indentation stays)
- Left alone: `<script>` and `<style>` (the editor formats them as TypeScript and CSS), `<pre>` and `<textarea>` (whitespace is content), quoted attribute values spanning lines
- Trailing whitespace is removed, runs of blank lines become one, and the file ends with one newline

How it works:

- It uses the same shadow files as type checking. On every edit, `wingfold shadow --json --stdin` returns the shadow file, the position map and Wingfold's warnings together (positions in UTF-16 units, as editors and TypeScript use)
- TypeScript's language service runs with the shadow files shown in memory as `X.wf.ts`. `import X from "./X.wf"` finds them through TypeScript's normal resolution, so components and plain `.ts` files form one project. A `.wf` that is not open gets its shadow from disk when imported
- Positions in the editor are mapped into the shadow file for each query, and the answers are mapped back to the `.wf`. The position right at the end of an expression is mapped too, for completion in templates
- The language service uses the TypeScript 5.9 API (TypeScript 7 has no API callable from JS yet). `wingfold check --types` works with both 7 and 5.9
- For find references and rename, shadows of every `.wf` under the root (except `node_modules`, `dist`, `target` and folders starting with `.`) are made from disk and joined with the `.ts` files into one project
- Attributes where a component is used are not copied into the shadow file; they appear as the key `"name"` of the props object, mapped to the attribute's position. Queries on the attribute are sent to that key
- Rename rewrites **only the places in the `.wf` whose text at that position equals the old name**. Code Wingfold generates (the props object where a component is used, the props type written a second time for the export) is never rewritten by position alone. Attributes where a component is used are rewritten because the generated `"name"` maps to the attribute, whose text is `name`
- A props type appears twice in the shadow file (for the variable and for the export), which TypeScript sees as different types. Places mapped from the same source position are treated as "twins": the search is run again from them and the results merged (duplicates at the same position removed)
- CSS uses vscode-css-languageservice. Everything outside `<style>` is blanked out, so positions are `.wf` positions as they are

The VS Code extension:

- **Installing**: search for "Wingfold" in the Extensions view (⇧⌘X on macOS, Ctrl+Shift+X on Windows and Linux) and install it, or run `code --install-extension wingfold.wingfold-vscode`
- The only other thing it needs is the `wingfold` command (set `wingfold.path` if it is not on the PATH). The language server is inside the extension and runs on the Node.js built into VS Code (no Node.js to install)

What it does:

- registers `.wf` as a language and highlights it (markup as HTML, `<script>` and the inside of `{…}` and `{#if …}` as TypeScript, `<style>` as CSS, `{#if}`, `{:else}`, `{/each}` and the like as keywords, tags starting with a capital letter as components)
- starts the language server, by default with **the Node.js built into VS Code** (settings: `wingfold.path`, `wingfold.nodePath`, `wingfold.serverPath`)

Other editors (Neovim, Helix and others): `npm install -g @wingfold/lsp` installs the `wingfold-lsp` command (it needs Node.js 20 or later and the `wingfold` command). It is the same server as the one inside the VS Code extension and speaks LSP over stdin and stdout. Setup examples are in [the README of @wingfold/lsp](https://github.com/me-you/wingfold/tree/main/packages/lsp)
