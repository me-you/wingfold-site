---
description: Generate an OpenAPI 3.1 document from the schemas of your endpoints, with a page to browse it.
---

An OpenAPI 3.1 document of the endpoints is made from the schemas given to `endpoint()`. Turn it on in `app/wf.json`:

```json
{ "openapi": { "title": "Wingfold demo API", "version": "1.0.0", "docs": "/api-docs" } }
```

- Served at `/openapi.json` (change it with `path`). Built once on the first request and kept
- `docs`: serves the Swagger UI (loaded from jsDelivr) at that path. Without it, `/api-docs` exists only under `wingfold kit dev`, not in production builds (`false` turns it off in development too)
- `"openapi": true` alone works (the title is the app's name, the version 1.0.0). `description` and `servers` can be given too
- A path that is already a route stops the build

What goes into the document:

| | |
|---|---|
| Paths | the routes of `+server.ts` (`[id]` becomes `{id}`) and their methods; pages are not included |
| `params`, `query` | parameters with their types, ranges, defaults and whether they are required. Functions without `endpoint()` get their path parameters as strings |
| `body` | JSON and form bodies (multipart when there are files) |
| `response` | the schema of what is returned (for the document only; not validated) |
| `doc` | `summary`, `description`, `tags`, `deprecated`, other responses (`{ 404: "Not found" }`) |
| 400 | the shape of validation errors, when there are input schemas |

```ts
export const GET = endpoint(
  { params: v.object({ id: v.int({ min: 1 }) }), response: TodoOut, doc: { summary: "One todo", tags: ["todos"], responses: { 404: "Not found" } } },
  (_ctx, { params }) => todos.find((t) => t.id === params.id) ?? error(404, "Not found"),
);
```

- Schemas become JSON Schema through Standard JSON Schema (`~standard.jsonSchema`). `v` supports it (`S["~standard"].jsonSchema.input({ target: "draft-2020-12" })`, draft-07 too). zod 4 and ArkType work as they are; pass valibot through `toStandardJsonSchema()`. Unsupported schemas become "anything"
- The third argument of `v.custom(test, message, schema)` gives its JSON Schema (`{ type: "string", format: "date-time" }` and the like)
- With a CSP from `securityHeaders({ csp })`, allow jsDelivr for the Swagger UI page
