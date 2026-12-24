---
description: Describe the shape of input with v or any Standard Schema library, and attach middleware and validation to each endpoint.
---

## Validating input (`v` and Standard Schema)

`v` from `@wingfold/kit` describes the shape of input (no dependencies). Schemas from any library that follows [Standard Schema](https://standardschema.dev) — zod, valibot, ArkType and others — work as they are (`v` is a Standard Schema too).

```ts
import { type Infer, v } from "@wingfold/kit";

export const NewTodo = v.object({
  title: v.string({ min: 1, max: 50 }),           // surrounding whitespace is trimmed
  priority: v.enum(["low", "normal", "high"]).default("normal"),
  due: v.string({ pattern: /\d{4}-\d{2}-\d{2}/ }).optional(),
  tags: v.array(v.string(), { max: 3 }).optional(),
});
export type NewTodo = Infer<typeof NewTodo>;      // the output type; InferInput is the sender's type
```

- `v.string({ min, max, email, url, pattern })`, `v.number({ min, max, int })`, `v.int()`, `v.boolean()`, `v.enum([...])`, `v.literal(x)`, `v.array(item, { min, max })`, `v.object(shape, { strict })`, `v.file({ maxBytes, types })`, `v.custom(test)`. `.optional()`, `.nullable()`, `.default(x)`, `.refine(ok, message)`
- Form, query and path values are strings, so `v` reads `"42"` as a number, `"on"` (a checkbox) as a boolean, and repeated fields as an array (`a.b` and `items.0.q` nest). With zod, use `z.coerce`
- Problems come back as `{ path: "items.0.title", message: "Required" }`

## Middleware and validation per endpoint (`endpoint()`, `action()`)

```ts
// app/routes/api/todos/+server.ts
import { endpoint, rateLimit, v } from "@wingfold/kit";
import { auth } from "../../../lib/auth.server.ts";

export const GET = endpoint({ query: v.object({ done: v.boolean().optional(), limit: v.int({ max: 100 }).default(20) }) }, (ctx, { query }) =>
  todos.filter((t) => query.done === undefined || t.done === query.done).slice(0, query.limit),
);

export const POST = endpoint({ use: [auth, rateLimit({ max: 5 })], body: NewTodo }, (ctx, { body }) =>
  save({ ...body, owner: ctx.locals.user.name }),    // ctx.locals.user is typed
);
```

- `use`: middleware for that method only (outermost first). `params`, `query`, `body`: validated before the handler gets them. Invalid input gets 400 `{ error: "invalid", where: "body", issues: [...] }`
- `body` may be JSON or a form (urlencoded or multipart)
- `derive((ctx) => ({ user }))`: middleware that adds values to `ctx.locals`. In `use`, the handler's `ctx.locals.user` is typed. `error(401)` stops the request. It is also a `Handle`, so it works in `hooks.ts` and `+middleware.ts`
- Declare the types of values that `hooks.ts` and `+middleware.ts` add with `declare global { namespace WF { interface Locals { user?: User } } }`
- Form actions: `action({ use, form: Schema }, (ctx, data) => …)`. Invalid input gives the page's `form` `{ invalid: true, issues, errors: { name: "…" }, values }` (400). `errors` holds the first message per field; `values` holds what was sent (to fill the form again)
