---
description: 事前レンダリングできないページを、一度描画したあとしばらくメモリから返せます。
---

事前レンダリングできない（データが変わる）ページを、一度描いたらしばらくメモリから返す。

60 秒間キャッシュする場合：

```ts
// +page.ts（+layout.ts に書けば、その下のすべてのページ）
export const cache = 60;   // 秒
```

期限が切れたあとも、古い結果を返しながら裏で描き直す場合：

```ts
// +page.ts
import type { PageCache } from "@wingfold/kit";

export const cache: PageCache = {
  maxAge: 60,
  staleWhileRevalidate: 600,
  vary: ["accept-language"],
};
```

| ページの古さ | 返し方 |
|---|---|
| `maxAge` 秒まで | キャッシュ済みのレスポンスをそのまま返す（`load` も描画も走らない。`x-wf-cache: hit`） |
| その後 `staleWhileRevalidate` 秒まで | キャッシュ済みのレスポンスをすぐ返し、裏で描き直して入れ替える（`x-wf-cache: stale`） |
| それより古い | 描き直す |

- GET だけ。HTML とページ移動用のデータは別々に、パスとクエリ（と `vary` のヘッダー）ごとにキャッシュする。キャッシュするのは HTTP 200 のレスポンスだけ
- **ユーザーごとのページはキャッシュしない**：Cookie を設定した応答、Cookie を送ってきたリクエストで Cookie を読んだ応答（`load`・`hooks.ts`・ミドルウェアのどこで読んでも）。Cookie のないリクエストで読んだ（何もなかった）応答は、**Cookie のないリクエストにだけ**返す。初めての訪問者やログインしていない人にはキャッシュ済みのページ、ログインしている人には毎回その人のページ
- Cookie を読まないページには `Cache-Control: public, max-age=0, s-maxage=…, stale-while-revalidate=…` を付ける（前に置いた CDN もキャッシュする。ブラウザは毎回確かめる）。Cookie を読むページには付けない（CDN は訪問者を見分けられないので）
- そのページのフォームのアクションが成功したら、そのページのキャッシュを無効にする。ほかの場所でデータを変えたときは `invalidate("/todos")`（`invalidate((path) => path.startsWith("/docs/"))`・`invalidate()` で全部）
- キャッシュはサーバーのプロセスのメモリに置き、1,000 ページまで（あふれたら、最後に使われてから最も時間がたったものから消す。LRU）。プロセスや Workers のインスタンスごとに別
- ストリーミングのページは、送り終えたものをまとめてキャッシュし、次からは 1 回で返す
