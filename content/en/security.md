---
description: Built-in middleware for common protections, and CSRF protection that is on by default.
---

## Built-in middleware

Each is a `Handle`, so it works in `hooks.ts`, `+middleware.ts`, `sequence()` and `endpoint({ use })`.

```ts
export const handle = sequence(logger(), securityHeaders({ hsts: true }));
```

| | |
|---|---|
| `cors({ origin, methods, headers, expose, credentials, maxAge })` | answers preflights (`OPTIONS`) and adds `Access-Control-*`. `origin` is `"*"`, a list or a function |
| `rateLimit({ max, window, key })` | at most `max` requests per `window` milliseconds per client (`ctx.ip` by default). Beyond that, 429 with `Retry-After` and `RateLimit-*` headers. Counted in the process's memory (per process or Workers instance) |
| `csrf({ allow })` | the same check as "CSRF" below, only there (for `"csrf": false` with some routes protected) |
| `securityHeaders({ hsts, frame, csp, referrer, permissions })` | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy`, `Permissions-Policy` (and HSTS and CSP when given). Headers set by handlers are not overwritten |
| `logger(log)` | one line per request: `GET /users/1 200 3.2ms` |
| `bodyLimit({ max, chunked })` | 413 when `Content-Length` exceeds `max` bytes. Bodies without a length (chunked) get 411 (`chunked: true` lets them through) |

- `ctx.ip`: the client's address (the connection's on Node, Bun and Deno; `cf-connecting-ip` on Workers). Behind a proxy it is the proxy's address, so use `rateLimit({ key: (ctx) => … })` with `X-Forwarded-For` or the like (only when the proxy sets it)
- `app/hooks.ts` and `*.server.ts` are server-only files (never sent to the client)

## CSRF (on by default)

Requests that other sites' pages can send without CORS (`POST`, `PUT`, `PATCH`, `DELETE` with a form body (urlencoded or multipart), `text/plain`, or no body) get 403 unless `Origin` is this server itself (the same as `Host`). `Sec-Fetch-Site: same-origin` passes. The check runs before `hooks.ts`, `+middleware.ts`, actions and endpoints, so refused requests never reach app code.

- Other bodies such as JSON need a preflight (CORS) from other sites, so they are not refused here (the `cors()` settings protect them)
- Submissions without `Origin` are refused too (current browsers always send it with forms). curl and server-to-server calls add `Origin`, or use the `"csrf"` setting

Change it in `app/wf.json`:

```json
{ "csrf": { "allow": ["https://partner.example"] } }
```

The `allow` origins can submit too. `"csrf": false` turns it off (`csrf()` can still be added as middleware to some routes). Settings of the wrong shape stop the build with what is needed.
