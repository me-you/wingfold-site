---
description: A +socket.ts file accepts WebSockets at its path, the same way on every runtime.
---

A `+socket.ts` in a routes folder accepts WebSockets at that path. It works the same on Node, Bun, Deno and Workers.

```ts
// routes/chat/[room]/+socket.ts
import { publish, socket, v } from "@wingfold/kit";

export default socket(
  {
    use: [auth],                                       // middleware before connecting (locals typed too)
    params: v.object({ room: v.string({ max: 20 }) }),
    query: v.object({ name: v.string().default("guest") }),
    input: v.object({ text: v.string({ min: 1, max: 200 }) }),   // what the client sends: validated
    output: v.object({ kind: v.enum(["joined", "said", "left"]), name: v.string(), text: v.string().optional() }), // what is sent: types only
  },
  {
    open(ws) { ws.subscribe(ws.params.room); },
    message(ws, m) { publish(ws.params.room, { kind: "said", name: ws.query.name, text: m.text }); },
    close(ws, code, reason) { … },
  },
);
```

From the browser, use the typed client (`socket` in `app/$api.ts`):

```ts
import { socket } from "../../$api.ts";

const chat = socket("/chat/:room").connect({ params: { room: "lobby" }, query: { name: "ada" } });
chat.on((e) => console.log(e.kind, e.name, e.text));   // type of e: output
chat.send({ text: "Hello" });                          // argument type: input (sent once open if called before)
await chat.opened;
chat.close();
```

- **Before the connection is accepted**, it is checked in the same order as HTTP requests: `Origin` (so other sites' pages cannot open it with the user's cookies; follows the `"csrf"` setting) → `params` and `query` → `hooks.ts` → `+middleware.ts` → `use`. If any of them answers (401 and the like), the connection is refused with that answer
- Messages are JSON both ways (`Uint8Array` stays binary). Input that does not match `input` never reaches the handler; the sender gets `{ error: "invalid", issues }`
- `ws`: `send`, `close`, `subscribe`, `unsubscribe`, `publish` (to others), `params`, `query`, `ctx` (cookies, `locals`, `ip`). `publish(topic, value)` works from anywhere (endpoints and actions too)
- Exceptions in handlers are logged on the server and the connection is closed with 1011
- Node has no WebSocket server, so Kit implements the protocol (RFC 6455: handshake, frames, fragmentation, ping/pong, closing; no compression extension; up to 16 MB per message)
- Topics live in the server process's memory. With several processes, something that spans processes (Redis and the like) is needed
- **Workers limitation**: a connection can be written to only from inside the request that opened it. `send` to your own connection works, but `publish` to other connections does not arrive (Durable Objects would be needed)
- A `+page.wf` or `+server.ts` may sit in the same folder (only requests asking for a WebSocket go to `+socket.ts`). Sockets are not in the OpenAPI document
