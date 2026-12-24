---
description: actions in +page.ts receive form submissions to the page, with validation and redirects.
---

`actions` in `+page.ts` receive `<form method="post">` submissions to that page (the same shape as SvelteKit):

```ts
import { type Ctx, fail, redirect } from "@wingfold/kit";

export const actions = {
  async default(ctx: Ctx) {
    const f = await ctx.form();
    const name = String(f.get("name") ?? "").trim();
    if (!name) return fail(400, { missing: "name" });
    save(name);
    return { added: true };
  },
  clear() {                       // <button formaction="?/clear">
    removeAll();
    redirect(303, "/");
  },
};
```

- A form without a name goes to `default`; `action="?/clear"` or `formaction="?/clear"` to `clear`. Unknown names get 404
- The value an action returns reaches the page as `form`. Then the page's and layouts' `load`s run again and the page is rendered again (200 on success, or the status of `fail(status, data)`)
- After a POST to a page, `redirect()` answers with 303 unless it is 307 or 308 (so the browser follows with GET). When the client router sent the form, the answer is 200 with `{ redirect }` and the router moves there. `error()` shows the error page
- `ctx.form()` reads both urlencoded and multipart bodies
- Pages with actions accept GET, HEAD and POST; pages without accept GET and HEAD only. Anything else gets 405 (with an `allow` header)
- **Works without JavaScript** (plain form submission). With the client router, POSTs to pages with actions are intercepted and sent with fetch; `form` and the new data are applied without a reload. On success the form is cleared; on failure (`fail`) the input stays. Redirects move inside the app. Layouts stay
- Add `data-wf-reload` to forms that should not be intercepted. When an action throws `error()`, the error page appears in place (see "Error pages on the client" in [Errors & Redirects](/docs/errors-redirects)). Only when the request itself fails is the form submitted again the plain way

## File uploads

Forms with files are read the same way, with `ctx.form()` in an action (or in an API in `+server.ts`).

```html
<!-- +page.wf -->
<form method="post" enctype="multipart/form-data">
  <input type="file" name="avatar" accept="image/*" />
  <input name="note" />
  <button>Send</button>
</form>
```

```ts
// +page.ts
import { type Ctx, fail } from "@wingfold/kit";

export const actions = {
  async default(ctx: Ctx) {
    const f = await ctx.form();
    const file = f.get("avatar");
    if (!(file instanceof File) || file.size === 0) return fail(400, { missing: "avatar" });
    if (!file.type.startsWith("image/")) return fail(415, { type: file.type });
    const bytes = new Uint8Array(await file.arrayBuffer());
    await saveAvatar(file.name, bytes); // to disk, or object storage (S3, R2, …)
    return { uploaded: file.name, size: file.size };
  },
};
```

```ts
// +middleware.ts (under this folder only: bodies over 5 MB get 413)
import { bodyLimit } from "@wingfold/kit";

export const handle = bodyLimit({ max: 5 * 1024 * 1024 });
```

- The `<form>` needs `enctype="multipart/form-data"` (without it, browsers send only the file name as a string)
- `f.get(name)` is a `File`: `name`, `type`, `size`, `arrayBuffer()`, `stream()`. Submitting without choosing a file gives a `File` whose `size` is 0. `<input type="file" multiple>` gives an array with `f.getAll(name)`
- It works without JavaScript. When the client router intercepts the form, it looks at `enctype` (or the button's `formenctype`) and sends the files too
- `ctx.form()` reads the whole body into memory. Limit the size with `bodyLimit` (for everything in `app/hooks.ts`, per folder in `+middleware.ts`). For large files such as videos, issue a signed URL from your storage and let the browser upload there directly
- Platforms such as Cloudflare Workers have a limit on the request size (depending on the plan)
- Submissions from other sites are refused with 403, as for any form
- With the Rust server: `ctx.multipart().await?` ([Rust Server](/docs/rust-server))
