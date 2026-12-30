---
description: How to use the wingfold command, and every subcommand and option.
---

The `wingfold` command comes with `@wingfold/cli`; its short alias `wf` runs the same thing. Inside a project, use `npx wingfold …` or the scripts in `package.json`.

## Everyday commands

```sh
wingfold create my-app              # create a new app
wingfold kit dev app                # development server (rebuilds and reloads on save)
wingfold kit build app --out dist   # build for production
wingfold kit run app cleanup        # run a command of app/commands (without a name: the list)
wingfold check app --types          # Wingfold's diagnostics and TypeScript type checking
wingfold test                       # run the tests
wingfold fmt app                    # re-indent the markup
```

## Building components only

```sh
wingfold build src --out dist               # default: the engine is chosen per component
wingfold build src --out dist --static-js   # all static JS (no .wasm)
wingfold build src --out dist --wasm        # every computation WASM can take goes to WASM
wingfold build src --out dist --dynamic-js  # JS that tracks dependencies at run time (for comparing and isolating bugs)
wingfold build src --out dist --ssr --runtime @wingfold/runtime/server   # for server rendering
```

## Diagnostics and inspection

```sh
wingfold build src --out dist       # the output shows the engine chosen per component, and why
wingfold check src --explain        # per value, function and template part: whether it can run in WASM, and its dependencies (the analysis)
wingfold check src --perf           # performance notes (WF201–204) too
wingfold check src --json           # results as JSON
wingfold rs src/App.wf              # the Rust a component becomes on the Rust server
wingfold parse src/App.wf           # syntax tree (JSON)
wingfold ir src/App.wf              # IR (JSON)
wingfold shadow src/App.wf          # the TypeScript used for type checking (--json adds the position map)
```

## Subcommands and options

| Command | Options |
|---|---|
| `wingfold create <dir>` | `--no-ai` (no files for AI assistants), `--db sqlite\|postgres\|mysql`, `--orm drizzle\|prisma`, `--ci github` (a workflow that checks and tests the app), `--rust` (a Rust server), `--shuttle`, `--wingfold-path <dir>`, `--wingfold-git <url>`, `--wingfold-version <v>` |
| `wingfold kit dev <app>` | `--port 3000`, `--runtime node\|bun\|deno`, `--title <text>` |
| `wingfold kit build <app> --out <dir>` | `--title <text>`, `--no-minify`, `--no-compress`, `--no-hash`, `--adapter vercel\|netlify`, `--runtime node,bun,deno,workers` |
| `wingfold kit run <app> [<command> …]` | `--runtime node\|bun\|deno` (before the command's name). What follows the name are the command's own arguments. See [Commands & Schedules](/docs/commands) |
| `wingfold test [<files\|dirs…>]` | `--frontend`, `--backend`, `--name <text\|/regex/>`, `--watch`, `--workers <n>`, `--isolate` (a process for every file), `--reporter <name>`, `--app <dir>` (the folder of the Kit app, `app` by default). See [Testing](/docs/testing) |
| `wingfold build <files\|dirs…> --out <dir>` | `--runtime <spec>`, `--ssr`, `--auto`, `--static-js`, `--wasm`, `--dynamic-js`, `--wasm-load fetch\|import\|embed`, `--worker-files` (Web Workers from files instead of blobs, for `worker-src 'self'`; see [Web Workers](/docs/workers)), `--wat`, `--dev` (the debug panel and the DevTools extension work) |
| `wingfold check <files\|dirs…>` | `--explain`, `--perf`, `--json`, `--types`, `--emit-dts` (writes `<Name>.d.wf.ts`), `--tsc <path>`, `--root <dir>` |
| `wingfold fmt <files\|dirs…>` | `--check` (check only), `--stdin`, `--indent <n>`, `--tabs` |
| `wingfold convert <files\|dirs…>` | `.vue`, `.jsx` and `.tsx` to `.wf`; `--out <dir>`, `--json`, `--no-check` |
| `wingfold rs <file.wf>` | `--props <json>` |
| `wingfold parse` / `ir` / `shadow <file.wf>` | — |
| `wingfold --version` | — |

## How it is shipped

- `@wingfold/cli` is a small launcher that runs the prebuilt binary for your platform. The binary is in `@wingfold/cli-<os>-<cpu>` (linux-x64, linux-arm64, darwin-x64, darwin-arm64, win32-x64), an `optionalDependency`, so only your platform's is installed. It ships the way esbuild and Biome do, so Rust is not needed
- App code imports `@wingfold/kit` and `@wingfold/runtime` (types for the editor and tsc, and the testing helpers)
- The `WF_BINARY` environment variable points to another `wingfold` binary (one you built yourself, for example)

## For people working on Wingfold itself

From the repository, build with Rust (see `CONTRIBUTING.md`).

```sh
cargo build                                    # makes ./target/debug/wingfold
cargo test                                     # Rust tests
cd e2e && npm install && npm test              # jsdom, type checking, Kit, the Language Server and more
cd e2e && npm run test:workers                 # --wasm-load import output and a Kit app inside workerd
cd e2e && npm run bench                        # the three engines compared
cd e2e/bench-server && npm install && npm run bench   # Kit against Elysia, Hono and a plain server (needs oha)
```

The runtime is written as TypeScript that runs once types are erased (erasable syntax only), so Node, Deno and Bun load it as is.
