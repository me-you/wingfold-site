---
description: +page.ts の actions で、そのページへのフォーム送信を受け取ります。検証やリダイレクトも扱えます。
---

`+page.ts` で `actions` を書くと、そのページへの `<form method="post">` を受け取る（SvelteKit と同じ形）：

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

- 名前のないフォームは `default`、`action="?/clear"` や `formaction="?/clear"` は `clear` に届く。ない名前は 404
- アクションが返した値は、ページが `form` として受け取る。そのあと、ページとレイアウトの `load` を実行し直して、ページをもう 1 度描く（成功なら 200、`fail(status, data)` ならその状態コード）
- ページへの POST のあとの `redirect()` は、307・308 以外を 303 にして返す（ブラウザが次のページを GET で取りに行くように）。クライアントのルーターが送ったときは、200 で `{ redirect }` を返し、ルーターがそこへ移動する。`error()` はエラーページ
- `ctx.form()` は urlencoded と multipart の両方を読む
- アクションのあるページは GET・HEAD・POST、ないページは GET・HEAD だけを受け付け、それ以外は 405（`allow` ヘッダー付き）
- **JavaScript なしでも動く**（普通のフォーム送信）。クライアントのルーターがあれば、アクションのあるページへの POST の送信を止めて、代わりに fetch で送り、ページを読み込み直さずに `form` と新しいデータを反映する。成功したらフォームを空に戻し、失敗（`fail`）なら入力をそのまま残す。リダイレクトはアプリ内で移る。レイアウトはそのまま残る
- ルーターに任せたくないフォームには `data-wf-reload` を付ける。アクションが `error()` を投げたときは、エラーページをその場に出す（[エラーとリダイレクト](/docs/errors-redirects)の「クライアントでのエラーページ」）。通信そのものに失敗したときだけ、普通のフォーム送信をやり直す

## ファイルのアップロード

ファイル付きのフォームも、アクション（または `+server.ts` の API）で `ctx.form()` から受け取る。

```html
<!-- +page.wf -->
<form method="post" enctype="multipart/form-data">
  <input type="file" name="avatar" accept="image/*" />
  <input name="note" />
  <button>送る</button>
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
    await saveAvatar(file.name, bytes); // ディスク・オブジェクトストレージ（S3・R2 など）へ
    return { uploaded: file.name, size: file.size };
  },
};
```

```ts
// +middleware.ts（このフォルダの下だけ、5 MB を超える送信を 413 で断る）
import { bodyLimit } from "@wingfold/kit";

export const handle = bodyLimit({ max: 5 * 1024 * 1024 });
```

- `<form>` に `enctype="multipart/form-data"` が要る（ないと、ブラウザはファイル名だけを文字列で送る）
- `f.get(名前)` は `File`：`name`・`type`・`size`・`arrayBuffer()`・`stream()`。ファイルを選ばずに送ると、`size` が 0 の `File` が届く。`<input type="file" multiple>` は `f.getAll(名前)` で配列になる
- JavaScript なしでも動く。クライアントのルーターが代わりに送るときも、`enctype`（ボタンの `formenctype`）を見て、ファイルごと送る
- `ctx.form()` は本文をまとめてメモリに読む。大きさは `bodyLimit`（`app/hooks.ts` で全体に、`+middleware.ts` でフォルダごとに）で抑える。動画のような大きなファイルは、ストレージの署名付き URL を発行して、ブラウザから直接送らせるほうがよい
- Cloudflare Workers などの実行環境には、リクエストの大きさの上限がある（プランによる）
- 別のサイトからの送信は、ほかのフォームと同じく 403 で断る
- Rust のサーバーでは `ctx.multipart().await?`（[Rust サーバー](/docs/rust-server)）
