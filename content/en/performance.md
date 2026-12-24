---
description: Kit measured against Elysia, Hono and plain servers on each runtime.
---

The same 4 routes, measured with oha from 64 connections for 4 seconds, 5 times (requests per second, the median of the 5). The other servers' pages are handwritten HTML in template literals (2,892 bytes). Wingfold's page is 3,722 bytes: it adds module preloads, hydration markers and a `Link` header.

| Runtime | Server | `/` (text) | `/json` | `/users/42` (parameter) | `/page/7` (a 20-item list page) |
|---|---|---:|---:|---:|---:|
| Bun | **wingfold kit** | 304,100 | 297,000 | 292,300 | 99,000 |
| Bun | Elysia 1.4 | 348,300 | 320,100 | 322,700 | 102,700 |
| Bun | Hono 4.13 | 315,500 | 278,400 | 262,200 | 100,700 |
| Bun | plain Bun.serve | 324,600 | 314,900 | 311,200 | 107,900 |
| Node | **wingfold kit** | 111,800 | 107,500 | 98,200 | 60,000 |
| Node | Elysia 1.4 (Node adapter) | 104,700 | 95,400 | 92,500 | 55,500 |
| Node | Hono 4.13 (node-server) | 100,300 | 89,100 | 90,600 | 56,100 |
| Node | plain node:http | 112,400 | 106,300 | 103,400 | 61,100 |

- Bun 1.4.5 and Node 22.24 on a 4-core Linux (aarch64) VM where the server and the load generator share the CPU (measured on 2026-12-20). Single runs can be 10–20% lower than the median; every run is in `e2e/bench-server/results/server-2026-12-20.json`
- **On Node**, wingfold kit is faster than Elysia and Hono on every route, and within about 5% of a plain node:http server
- **On Bun**, wingfold kit is about 6–8% below plain Bun.serve. For APIs Elysia is about 8–15% faster, and Hono is slower for `/json` and parameters; pages are in the same range as Elysia and Hono
- Wingfold's page is larger (above) and goes through all of Kit: routing, `load` and the page data as JSON for hydration
- Per request, page rendering (from running the route to the HTML string) took 8–10 µs (measured earlier on a 2-core machine)
- The benchmark set is `e2e/bench-server` (`npm run bench`); it also checks that every server answers 200
