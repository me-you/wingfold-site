---
description: load・API・フォーム送信から、Cookie とレスポンスヘッダーを読み書きできます。
---

`load`・API・フォームのアクションのどこからでも使える：

```ts
export function load(ctx: Ctx) {
  ctx.setHeaders({ "cache-control": "no-store" });
  return { name: ctx.cookies.get("name") ?? "" };
}
// アクションの中で
ctx.cookies.set("name", name, { maxAge: 60 * 60 * 24 * 30 });
ctx.cookies.delete("name");
```

- `cookies.get(name)`・`getAll()`：リクエストの `cookie` ヘッダーを、初めて使ったときに解析する（値は URL デコード）
- `cookies.set(name, value, opts)`：既定は `Path=/`・`HttpOnly`・`SameSite=Lax`、`Secure` は localhost 以外で付く（開発中の http でも使えるように）。`maxAge`・`expires`・`domain`・`path`・`httpOnly`・`secure`・`sameSite` を指定できる。set した値は、同じリクエストのあとの `load` から `get` で読める
- `setHeaders({...})`：応答にヘッダーを足す。`set-cookie` は `cookies` で指定する（`setHeaders` に渡すとエラー）
- 指定したヘッダーと Cookie は、応答が何になっても（ページ・JSON・リダイレクト・エラーページ・API が返した `Response`）付く。`Set-Cookie` は 1 つずつ別のヘッダーとして送る（Node は配列で、Bun・Workers は `Headers.append`）
- 使わなければ何もしない：Cookie の解析も、ヘッダーの追加もない
