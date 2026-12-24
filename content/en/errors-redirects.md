---
description: Use error() and redirect() in load or an API, and show errors with +error.wf.
---

Written as in SvelteKit, inside `load` or an API:

```ts
import { error, redirect } from "@wingfold/kit";

export function load(ctx: Ctx) {
  if (ctx.params.id === "0") redirect(303, "/users/1");
  if (!/^\d+$/.test(ctx.params.id)) error(404, `No user "${ctx.params.id}"`);
  return { id: Number(ctx.params.id) };
}
```

- `redirect(status, location)`: answers with that status and a `location` header
- `error(status, message)`: for a page, shows the nearest `+error.wf` (seen from that page) inside the layouts down to its folder, with that status. The error page receives `error` (`status`, `message`). For an API, answers `{ "message": … }` as JSON
- Unexpected exceptions show the same error page as 500 (the exception is not shown on screen, only logged on the server)
- URLs no route matches show `routes/+error.wf` with 404
- Error pages hydrate too. When a layout's own `load` fails, the error page is shown without layouts
- While moving between pages, redirects are followed inside the browser (the redirecting URL is not kept in history). The title follows the navigation too

**Error pages on the client**: when `load` throws `error()` during navigation, or a form action throws `error()`, the nearest `+error.wf` appears in place inside its layouts, without a reload.

- Error responses to data-only requests carry what showing the error page needs (`error`, its layouts' `layoutData`, the title, `<meta>`, `<link>`) as JSON. The router knows each page's nearest error page component from `/_wf/routes.js`
- Shared layouts stay (DOM and state). An action runs only once
- Only when the error page's own layout `load` fails, or the request itself fails, is the URL loaded normally
