---
description: The build writes app/$api.ts from your endpoints, so pages call APIs with typed functions.
---

`wingfold kit build` (and `wingfold kit dev`) writes `app/$api.ts` from `routes/**/+server.ts`, so pages can call endpoints with typed calls. `wingfold check --types` writes it too.

```ts
import { api, ApiError } from "../../$api.ts";

const todos = await api("/api/todos").GET({ query: { limit: 10 } });   // type: what GET returns (Dates become strings)
await api("/api/todos").POST({ body: { title: "Milk" } });             // body type: the input of NewTodo (priority can be left out)
await api("/api/todos/:id").PATCH({ params: { id: 3 }, body: { done: true } });
```

- Paths have the shape the server matches (`[id]` is `:id`). Unknown paths and methods, missing `params` or `body`, and values of the wrong type are type errors
- For an `endpoint()` handler, the arguments are the input types of the `params`, `query` and `body` schemas, and the result is the handler's value as JSON. For a plain `export function GET(ctx)`, only the result is typed
- Anything other than 2xx throws an `ApiError` (`status`, and `body` with the JSON content if any). `body` can also be a `FormData`
- For the browser (`fetch` with relative URLs). Server `load`s call the functions directly
- The types use `import type` only, so server code never reaches the client. The file is rewritten only when its content changes (so `wingfold kit dev` does not loop)
