---
description: Serve pages that cannot be prerendered from memory for a while after rendering them once.
---

Pages that cannot be prerendered (their data changes) can be served from memory for a while after being rendered once.

To cache for 60 seconds:

```ts
// +page.ts (in +layout.ts, every page below)
export const cache = 60;   // seconds
```

To keep serving the old result while it is rendered again in the background after it expires:

```ts
// +page.ts
import type { PageCache } from "@wingfold/kit";

export const cache: PageCache = {
  maxAge: 60,
  staleWhileRevalidate: 600,
  vary: ["accept-language"],
};
```

| Age of the page | Served |
|---|---|
| up to `maxAge` seconds | the kept page as it is (neither `load` nor rendering runs; `x-wf-cache: hit`) |
| then up to `staleWhileRevalidate` seconds | the kept page at once, rendered again in the background and replaced (`x-wf-cache: stale`) |
| older | rendered again |

- GET only. HTML and navigation data are kept separately, per path and query (and the `vary` headers). Only 200 responses are kept
- **Pages made for one person are not kept**: responses that set cookies, and responses that read cookies on a request that sent some (whether `load`, `hooks.ts` or middleware read them). A response that read cookies on a request without any (and found nothing) is served **only to requests without cookies**. First-time visitors and signed-out users get the kept page; signed-in users get their own page every time
- Pages that do not read cookies get `Cache-Control: public, max-age=0, s-maxage=…, stale-while-revalidate=…` (a CDN in front keeps them too; browsers check every time). Pages that read cookies do not (a CDN cannot tell visitors apart)
- A successful form action on a page invalidates that page's cache. When data changes elsewhere, call `invalidate("/todos")` (`invalidate((path) => path.startsWith("/docs/"))`, or `invalidate()` for everything)
- Pages are kept in the server process's memory, up to 1,000 (the least recently used go first: LRU). Each process or Workers instance has its own
- Streamed pages are kept as a whole once sent, and served in one go after that
