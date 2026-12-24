---
description: load や API で error() と redirect() を使い、エラーは +error.wf で表示します。
---

`load` や API の中で、SvelteKit と同じように書く：

```ts
import { error, redirect } from "@wingfold/kit";

export function load(ctx: Ctx) {
  if (ctx.params.id === "0") redirect(303, "/users/1");
  if (!/^\d+$/.test(ctx.params.id)) error(404, `ユーザー「${ctx.params.id}」はいません`);
  return { id: Number(ctx.params.id) };
}
```

- `redirect(status, location)`：その状態コードと `location` ヘッダーで返す
- `error(status, message)`：ページなら、そのページから見て一番近い `+error.wf` を、そのフォルダまでのレイアウトの中に、その状態コードで表示する。エラーページは `error`（`status`・`message`）を受け取る。API なら `{ "message": … }` を JSON で返す
- 想定外の例外は 500 として同じエラーページを出す（例外の中身は画面に出さず、サーバーのログにだけ出す）
- どのルートにも合わない URL は、`routes/+error.wf` を 404 で表示する
- エラーページもハイドレーションされる。レイアウトの `load` 自体が失敗したときは、レイアウトなしでエラーページだけを出す
- ページ間の移動中：リダイレクトはブラウザの中でその先へ移る（リダイレクトする URL は履歴に残らない）。タイトルも移動に合わせて変わる

**クライアントでのエラーページ**：ページ間の移動中に `load` が `error()` を投げたとき、フォームのアクションが `error()` を投げたときは、ページを読み込み直さずに、一番近い `+error.wf` をそのレイアウトの中にその場で出す。

- データだけの要求へのエラー応答は、エラーページの表示に要るもの（`error`・そのレイアウトの `layoutData`・タイトル・`<meta>`・`<link>`）を JSON で返す。ルーターは、各ページの近くのエラーページのコンポーネントを `/_wf/routes.js` で知っている
- 共通のレイアウトはそのまま残る（DOM も状態も）。アクションは 1 回しか実行されない
- エラーページのレイアウト自体の `load` が失敗したとき、または通信に失敗したときだけ、その URL を普通に読み込む
