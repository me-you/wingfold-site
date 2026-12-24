---
description: Read and set cookies and response headers from load, APIs and form actions.
---

Available from `load`, APIs and form actions alike:

```ts
export function load(ctx: Ctx) {
  ctx.setHeaders({ "cache-control": "no-store" });
  return { name: ctx.cookies.get("name") ?? "" };
}
// inside an action
ctx.cookies.set("name", name, { maxAge: 60 * 60 * 24 * 30 });
ctx.cookies.delete("name");
```

- `cookies.get(name)`, `getAll()`: parse the request's `cookie` header on first use (values are URL-decoded)
- `cookies.set(name, value, opts)`: defaults to `Path=/`, `HttpOnly`, `SameSite=Lax`, with `Secure` everywhere except localhost (so it works over http in development). `maxAge`, `expires`, `domain`, `path`, `httpOnly`, `secure` and `sameSite` can be set. A value set is visible to `get` in later `load`s of the same request
- `setHeaders({...})`: adds headers to the response. Use `cookies` for `set-cookie` (passing it to `setHeaders` is an error)
- The headers and cookies are added whatever the response turns out to be (a page, JSON, a redirect, an error page, a `Response` from an API). Each `Set-Cookie` is sent as its own header (an array on Node, `Headers.append` on Bun and Workers)
- Unused, they cost nothing: no cookie parsing and no headers added
