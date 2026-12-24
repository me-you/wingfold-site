---
description: session() は、サインインしたユーザーのデータを Cookie に保存します。Web Crypto だけを使うので、どのランタイムでも同じように動きます。
---

ログインした人の情報を Cookie に入れて持つ。Web Crypto だけを使うので、4 つの実行環境で同じに動く。

```ts
// lib/session.server.ts
import { type Session, session, v } from "@wingfold/kit";

export interface User { id: number; name: string }
declare global { namespace WF { interface Locals { session?: Session<User>; user?: User } } }

export const login = session<User>({
  secret: env.SESSION_SECRET,          // $env.server.ts から。32 文字以上。配列なら先頭で暗号化し、全部で開く（鍵の入れ替え）
  maxAge: 60 * 60 * 24,                // 秒（既定 7 日）
  schema: v.object({ id: v.int(), name: v.string() }),   // 読んだときに確かめる（合わなければセッションなし）
});
```

```ts
// app/hooks.ts（または +middleware.ts）：ctx.locals.session を置く
import { login } from "./lib/session.server.ts";

export const handle = login;
```

アクションの中で、ログイン・ログアウトする（抜粋）：

```ts
ctx.locals.session!.set({ id: 1, name: "ada" });   // Cookie を書く
ctx.locals.session!.destroy();                     // Cookie を消す
ctx.locals.session?.data;                          // ログインしている人、または null
```

ログインしている人だけが使える API（`ctx.locals.user` に型が付く。いなければ 401）：

```ts
// app/routes/api/me/+server.ts
import { endpoint } from "@wingfold/kit";
import { login } from "../../../lib/session.server.ts";

export const GET = endpoint({ use: [login.required()] }, (ctx) => ctx.locals.user.name);
```

ページなら、ログインしていない人をログインのページへ送る：

```ts
// app/routes/account/+middleware.ts
import { login } from "../../lib/session.server.ts";

export const handle = login.required({ redirect: "/login" });
```

- Cookie の中身はデータそのものを **AES-256-GCM で暗号化**したもの（鍵は秘密の値から HKDF で作る）。ブラウザからは読めず、書き換えると開けなくなる（セッションなしになる）。期限は Cookie の中にも入っていて、古い Cookie を使い回しても期限切れになる
- 既定は `HttpOnly`・`SameSite=Lax`・`Path=/`（localhost 以外では `Secure`）。`rolling: true` で、リクエストのたびに期限を延ばす
- Cookie に入るのは約 4 KB まで（超えると例外）。入れるのは id などだけにする
- 秘密の値が短い（32 文字未満）と、`session()` を作った時点で例外（関数で渡したときは最初に読んだとき）
- Cookie を読むので、そのリクエストのページはキャッシュされない（「ページのキャッシュ」）。フォームの送信は CSRF の確認（最初から有効）が守る
- パスワード：`hashPassword(password)`（PBKDF2-SHA-256・60 万回・ランダムな salt。`pbkdf2$回数$salt$hash` の文字列）と `verifyPassword(password, stored)`（一定時間で比べる）。Workers の無料プランは 1 リクエストの CPU 時間が短いので、回数を減らすか有料プランで

サンプル：`/account`（ログイン・ログアウト。名前 ada、パスワード lovelace）、`/api/me`（ログインしている人だけ）。
