---
description: +socket.ts を置くと、そのパスで WebSocket を受け付けます。どのランタイムでも同じように動きます。
---

ルートのフォルダに `+socket.ts` を置くと、そのパスで WebSocket を受ける。Node・Bun・Deno・Workers で同じに動く。

```ts
// routes/chat/[room]/+socket.ts
import { publish, socket, v } from "@wingfold/kit";

export default socket(
  {
    use: [auth],                                       // 接続の前のミドルウェア（locals も型付き）
    params: v.object({ room: v.string({ max: 20 }) }),
    query: v.object({ name: v.string().default("guest") }),
    input: v.object({ text: v.string({ min: 1, max: 200 }) }),   // クライアントが送るもの：検証する
    output: v.object({ kind: v.enum(["joined", "said", "left"]), name: v.string(), text: v.string().optional() }), // 送るもの：型だけ
  },
  {
    open(ws) { ws.subscribe(ws.params.room); },
    message(ws, m) { publish(ws.params.room, { kind: "said", name: ws.query.name, text: m.text }); },
    close(ws, code, reason) { … },
  },
);
```

ブラウザからは型付きクライアント（`app/$api.ts` の `socket`）で：

```ts
import { socket } from "../../$api.ts";

const chat = socket("/chat/:room").connect({ params: { room: "lobby" }, query: { name: "ada" } });
chat.on((e) => console.log(e.kind, e.name, e.text));   // e の型：output
chat.send({ text: "こんにちは" });                        // 引数の型：input（開く前に送ったものは開いてから送る）
await chat.opened;
chat.close();
```

- **接続を受け入れる前**に、HTTP のリクエストと同じ順で確かめる：`Origin`（ほかのサイトのページがユーザーのクッキーで開けないように。`"csrf"` の設定に従う）→ `params`・`query` → `hooks.ts` → `+middleware.ts` → `use`。どれかが答えを返したら（401 など）、その答えで断る
- メッセージはどちらの向きも JSON（`Uint8Array` はバイナリのまま）。`input` に合わないものはハンドラーに渡さず、送った側に `{ error: "invalid", issues }` を返す
- `ws`：`send`・`close`・`subscribe`・`unsubscribe`・`publish`（自分以外に）、`params`・`query`・`ctx`（クッキー・`locals`・`ip`）。どこからでも `publish(topic, value)`（エンドポイントやアクションから送れる）
- ハンドラーの例外はサーバーのログに出し、その接続を 1011 で閉じる
- Node は WebSocket のサーバーを持たないので、プロトコル（RFC 6455：ハンドシェイク・フレーム・分割・ping/pong・閉じる手順）を Kit が実装した（圧縮の拡張はなし、1 メッセージ 16 MB まで）
- トピックはサーバーのプロセスのメモリにある。プロセスが複数あるときは、プロセスをまたぐ仕組み（Redis など）が要る
- **Workers の制限**：接続はそれを開いたリクエストの中からしか書けない。自分の接続への `send` は動くが、ほかの接続への `publish` は届かない（Durable Objects が要る）
- 同じフォルダに `+page.wf` や `+server.ts` があってもよい（WebSocket を求めるリクエストだけが `+socket.ts` に行く）。OpenAPI の文書には入らない
