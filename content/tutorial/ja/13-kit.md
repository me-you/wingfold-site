---
title: サーバーからページを届ける
chapter: アプリ
---

ページをサーバーから届けたいとき（最初の表示を速く、検索エンジンに内容を、データベースを使う）は Kit の出番です。ルートはファイルになり、データはサーバーで動く `load` から来ます。

```text
app/routes/users/[id]/
├─ +page.ts    load：サーバーで動く
└─ +page.wf    ページ（このコンポーネント）
```

```ts
// app/routes/users/[id]/+page.ts
export async function load(ctx) {
  const user = await db.user.find(Number(ctx.params.id));   // データベースも秘密の値もサーバーの中
  return { name: user.name, joined: user.joined };
}
```

ページは、`load` が返したものを `data` として、パスのパラメーターを `params` として受け取ります。右のコンポーネントはそのページで、ここで動くように仮の値を入れてあります。Kit はこれをサーバーで HTML にし、ブラウザが引き継ぎます。ページ間のリンクは、SPA ルーターと同じく読み込み直さずに移動します。

## やってみよう

Kit はサーバーで動くので、手元でアプリを作ってみましょう：

```sh pm
npx @wingfold/cli create my-app
cd my-app && npm install
npm run dev
```

チュートリアルはここまでです。続きは [Kit](/docs/kit)・[アプリに組み込む](/docs/setup)、または [Playground](/playground) で。
