---
description: How Kit runs natively on Bun, Node.js, Deno and Cloudflare Workers.
---

| Runtime | Start | How |
|---|---|---|
| Bun | `bun dist/server/bun.js` | routes are registered as they are in `Bun.serve`'s `routes`. Bun itself (Zig) matches URLs, and handlers build Responses directly. APIs are registered per method, so Bun routes unsupported methods to a 405 |
| Node.js | `node dist/server/node.js` | uses `node:http` directly. No Request / Response objects per request (the main reason frameworks are slow on Node). The path is cut from `req.url`, looked up with a generated matcher, and answered with `writeHead` / `end` with a Content-Length. A Request is built only when `ctx.request` is used |
| Cloudflare Workers | `dist/server/workers.js` (static files are `dist/client`, served by Workers Static Assets) | a fetch handler; matching with the generated function |
| Deno | `deno run --allow-net --allow-read --allow-env dist/server/deno.js` | a fetch handler passed to `Deno.serve`; matching with the generated function. Static files under `/_wf/` are read with `Deno.readFile` and kept in memory once read |

- **The route matcher is generated at build time**: fixed paths are one Map lookup; paths with parameters are first split by their number of segments, then the fixed parts are compared (`/users/new` before `/users/:id`). No route table is built and no regular expression runs at run time
- Server work stays synchronous unless a route is async (no Promises are made)
- The build output runs on its own: the runtime and adapters are built into the `wingfold` command and written into `dist` as JS
- **Only the runtimes you use**: with `"runtimes"` in `app/wf.json`, the build writes only those entries (`dist/server/<name>.js`) and their adapters; without it, all four. The names are `node`, `bun`, `deno` and `workers`. For a single build, `wingfold kit build … --runtime bun,workers` (takes precedence over `wf.json`). With `--adapter vercel`, the Node adapter is added for you. `wingfold kit dev` runs whatever this says

```json
{ "runtimes": ["workers", "bun"] }
```
