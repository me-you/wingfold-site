---
description: The files that wingfold create writes, and the file names Kit recognizes.
---

`wingfold create my-app` writes a small app that has zero warnings and zero errors. Everything the framework reads lives in `app/`.

```text
my-app/
├─ app/
│  ├─ routes/
│  │  ├─ +layout.wf        the layout around every page
│  │  ├─ +layout.ts        its data (load), title and meta
│  │  ├─ +page.wf          the home page
│  │  ├─ +page.ts          its data
│  │  ├─ +error.wf         the error page
│  │  └─ api/hello/
│  │     └─ +server.ts     an API endpoint (GET /api/hello)
│  ├─ lib/
│  │  └─ Counter.wf        a component
│  ├─ static/              served as is (favicon.svg → /favicon.svg)
│  └─ wf.json              settings (env, i18n, css, openapi…)
├─ tests/
│  ├─ app.test.ts          the app's tests (npm test; APIs, pages and components checked without a server)
│  └─ tsconfig.json
├─ package.json            dev, build, start, check, cmd, test
├─ tsconfig.json
├─ README.md / README.ja.md
├─ .gitignore              generated files excluded too
├─ AGENTS.md               notes for AI assistants
├─ CLAUDE.md               for Claude Code (reads AGENTS.md)
└─ .claude/skills/wingfold-kit/
   ├─ SKILL.md
   └─ references/llms-full.txt
```

With `--no-ai`, `AGENTS.md`, `CLAUDE.md` and `.claude/` are not written.

## Files in `routes/`

The folder structure is the URL structure. `routes/users/[id]/+page.wf` is `/users/:id`.

| File | What it is |
|---|---|
| `+page.wf` | A page |
| `+page.ts` | The page's `load`, `title()`, `meta()`, `prerender`, `cache` and form actions |
| `+layout.wf` / `+layout.ts` | A layout for every page below the folder, and its data |
| `+error.wf` | The page shown for errors below the folder |
| `+server.ts` | An API endpoint (`GET`, `POST`, …) |
| `+middleware.ts` | Middleware for every route below the folder |
| `+socket.ts` | A WebSocket endpoint |

## Other files in `app/`

| File | What it is |
|---|---|
| `wf.json` | Settings: `env`, `i18n`, `css`, `images`, `csrf`, `openapi`, `timezone` (all optional) |
| `hooks.ts` | Runs before and after every request (`export const handle`) |
| `commands/<name>.ts` | Work that runs by hand or on a schedule ([Commands & Schedules](/docs/commands)). The folder is only for commands: start the names of other files with `_` |
| `.env` | Environment variables for `wingfold kit dev` and public values at build time |
| `i18n/<language>.json` | Messages for each language |
| `app.css` | The app's stylesheet (your own CSS or Tailwind's output) |

## File names

Two source files of one folder may not be written to the same file: `Card.wf` next to `Card.ts` or `Card.wf.ts` (all `Card.js`), or names that differ only in case (one file on macOS and Windows). `wingfold build` and Kit stop with an error that names both; rename one of them.

## Generated files

The build writes these. Do not edit them; they are written again on each build.

| File | What it is |
|---|---|
| `$api.ts` | The typed client for your API endpoints |
| `$env.ts` / `$env.server.ts` | Typed environment variables |
| `$i18n.ts` | `t()`, `href()`, `n()`, `d()` typed from your messages |
