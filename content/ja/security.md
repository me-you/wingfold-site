---
description: よく使う保護のための組み込みミドルウェアと、標準で有効な CSRF 対策です。
---

## 定番のミドルウェア

どれも `Handle` なので `hooks.ts`・`+middleware.ts`・`sequence()`・`endpoint({ use })` で使える。

```ts
export const handle = sequence(logger(), securityHeaders({ hsts: true }));
```

| | |
|---|---|
| `cors({ origin, methods, headers, expose, credentials, maxAge })` | プリフライト（`OPTIONS`）に答え、`Access-Control-*` を付ける。`origin` は `"*"`・一覧・関数 |
| `rateLimit({ max, window, key })` | クライアントごと（既定は `ctx.ip`）に `window` ミリ秒で `max` 回まで。超えると 429 と `Retry-After`、`RateLimit-*` ヘッダー。数えるのはそのプロセスのメモリ（プロセスや Workers のインスタンスごと） |
| `csrf({ allow })` | 下の「CSRF」と同じ確認をそこだけで（`"csrf": false` にして一部のルートだけ守るとき） |
| `securityHeaders({ hsts, frame, csp, referrer, permissions })` | `X-Content-Type-Options`・`Referrer-Policy`・`X-Frame-Options`・`Cross-Origin-Opener-Policy`・`Permissions-Policy`（と指定した HSTS・CSP）。ハンドラが付けたものは上書きしない |
| `logger(log)` | `GET /users/1 200 3.2ms` を 1 行ずつ |
| `bodyLimit({ max, chunked })` | `Content-Length` が `max` バイトを超えると 413。長さのない（chunked の）本文は 411（`chunked: true` で通す） |

- `ctx.ip`：クライアントのアドレス（Node・Bun・Deno は接続のもの、Workers は `cf-connecting-ip`）。プロキシの後ろではプロキシのアドレスなので、`rateLimit({ key: (ctx) => … })` で `X-Forwarded-For` などを（プロキシが付けるときだけ）
- `app/hooks.ts` と `*.server.ts` はサーバーだけのファイル（クライアントには配らない）

## CSRF（最初から有効）

ほかのサイトのページが CORS なしで送れるリクエスト（`POST`・`PUT`・`PATCH`・`DELETE` で、本文がフォーム（urlencoded・multipart）か `text/plain`、または本文なし）は、`Origin` がこのサーバー自身（`Host` と同じ）でなければ 403 にする。`Sec-Fetch-Site: same-origin` なら通す。`hooks.ts`・`+middleware.ts`・アクション・エンドポイントより先に確かめるので、拒んだリクエストはアプリのコードに一切届かない。

- JSON などそれ以外の本文は、ほかのサイトからはプリフライト（CORS）が要るので、ここでは拒まない（`cors()` の設定が守る）
- `Origin` のない送信も拒む（いまのブラウザはフォームの送信に必ず付ける）。curl やサーバー間の呼び出しは `Origin` を付けるか、`"csrf"` の設定で

`app/wf.json` で変えられる：

```json
{ "csrf": { "allow": ["https://partner.example"] } }
```

`allow` のオリジンからも送れる。`"csrf": false` で止める（その場合も `csrf()` をミドルウェアとして一部のルートにだけ付けられる）。形の違う設定はビルドが止まり、何が要るかを示す。
