---
description: session() keeps the signed-in user's data in a cookie, using only Web Crypto, so it works the same on every runtime.
---

Keeps the signed-in user's data in a cookie. It uses only Web Crypto, so it works the same on all four runtimes.

```ts
// lib/session.server.ts
import { type Session, session, v } from "@wingfold/kit";

export interface User { id: number; name: string }
declare global { namespace WF { interface Locals { session?: Session<User>; user?: User } } }

export const login = session<User>({
  secret: env.SESSION_SECRET,          // from $env.server.ts; at least 32 characters. An array encrypts with the first and opens with any (key rotation)
  maxAge: 60 * 60 * 24,                // seconds (default 7 days)
  schema: v.object({ id: v.int(), name: v.string() }),   // checked when read (no session if it does not match)
});
```

```ts
// app/hooks.ts (or +middleware.ts): puts ctx.locals.session in place
import { login } from "./lib/session.server.ts";

export const handle = login;
```

Logging in and out, inside an action (excerpt):

```ts
ctx.locals.session!.set({ id: 1, name: "ada" });   // writes the cookie
ctx.locals.session!.destroy();                     // removes the cookie
ctx.locals.session?.data;                          // the signed-in user, or null
```

An API for signed-in users only (`ctx.locals.user` is typed; 401 otherwise):

```ts
// app/routes/api/me/+server.ts
import { endpoint } from "@wingfold/kit";
import { login } from "../../../lib/session.server.ts";

export const GET = endpoint({ use: [login.required()] }, (ctx) => ctx.locals.user.name);
```

For pages, send people who are not signed in to the login page:

```ts
// app/routes/account/+middleware.ts
import { login } from "../../lib/session.server.ts";

export const handle = login.required({ redirect: "/login" });
```

- The cookie holds the data itself, **encrypted with AES-256-GCM** (the key is derived from the secret with HKDF). Browsers cannot read it, and a tampered cookie does not open (no session). The expiry is inside the cookie too, so reusing an old cookie still expires
- Defaults: `HttpOnly`, `SameSite=Lax`, `Path=/` (`Secure` except on localhost). `rolling: true` extends the expiry on every request
- A cookie holds about 4 KB (more throws). Store only an id or similar
- A short secret (under 32 characters) throws when `session()` is created (when passed as a function, when first read)
- Reading the cookie means the page for that request is not cached (see "Page caching"). Form submissions are protected by the CSRF check (on by default)
- Passwords: `hashPassword(password)` (PBKDF2-SHA-256, 600,000 iterations, a random salt; a `pbkdf2$iterations$salt$hash` string) and `verifyPassword(password, stored)` (constant-time comparison). The Workers free plan allows little CPU time per request, so lower the iterations or use a paid plan

The sample has `/account` (log in and out; name ada, password lovelace) and `/api/me` (signed-in users only).
