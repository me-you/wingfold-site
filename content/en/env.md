---
description: List the environment variables in wf.json and use them as typed values on the server and in the browser.
---

Listing the environment variables an app uses in `app/wf.json` makes the build write two typed modules.

```json
{ "env": {
    "SESSION_SECRET": { "min": 32 },
    "DATABASE_URL": { "type": "url", "optional": true },
    "TODO_LIMIT": { "type": "int", "default": 20, "min": 1, "max": 100 },
    "MODE": { "type": "enum", "values": ["dev", "prod"], "default": "dev" },
    "PUBLIC_SITE_NAME": { "public": true, "default": "Wingfold demo" }
} }
```

```ts
// server code (+page.ts, +server.ts, .server.ts and the like)
import { env } from "../$env.server.ts";

const limit = env.TODO_LIMIT;       // number
const secret = env.SESSION_SECRET;  // string
```

```ts
// anywhere (browser code too)
import { env } from "../$env.ts";

const siteName = env.PUBLIC_SITE_NAME;  // the value at build time
```

| | `app/$env.server.ts` | `app/$env.ts` |
|---|---|---|
| Contents | variables that are not `public` | variables with `"public": true` |
| When values are read | when the server starts (`process.env` and the like on Node, Bun and Deno; the Worker's vars and secrets on Workers) | at build time (the build's environment → `app/.env` → `default`) |
| Wrong or missing | stops the server, listing every problem (`SESSION_SECRET: the length must be at least 32`, …) | stops the build |
| In the browser | cannot be imported (below) | usable |

- Types: `string` (default), `int`, `number`, `boolean` (true/1/yes/on and false/0/no/off), `url`, `enum` (`values`). `min` and `max` are the length for strings and the value for numbers. `optional` (`undefined` when absent), `default` (also checked at build time)
- `url` checks that the value reads as a WHATWG URL (the same check as `URL.canParse`): `https://example.com`, `postgres://…` and `file:local.db` pass, `https://` with no host does not. The TypeScript server, the Rust build and the Rust server give the same result
- An empty value counts as absent
- `wingfold kit dev` passes `app/.env` to the server (what is already in the environment wins; restart `wingfold kit dev` after changing `.env`). In production, use the environment's variables
- Never give secrets a `default` (the default `SESSION_SECRET` of the sample is for the demo only)

**Server-only files cannot be imported from the browser side**: when code that runs in the browser (`.wf` components, browser `.ts`) imports `*.server.ts` (including `$env.server.ts`), `hooks.ts`, `+page.ts` or other server files of the routes, the build stops (so secrets and database code never reach the browser). `import type` and type-only `import { type User }` are erased, so they are fine.
