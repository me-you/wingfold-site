---
description: 本番と同じビルドのアプリを、サーバーもポートも使わずにテストの中から呼び出せます。
---

アプリを**本番と同じビルドのまま、テストのプロセスの中で**呼ぶ。サーバーもポートも使わないので速く、並べて走らせても衝突しない。`node --test`・Vitest・Bun のテストのどれからでも使える（`wingfold create` の雛形は `npm test` = `node --test` と `tests/app.test.ts` 入り）。

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();                       // wingfold kit build app --no-hash を .wf の中へ（プロセスで 1 回。テストファイルは並列に動かせる）
await app.get("/api/hello?name=a");                // Response
await app.post("/api/todos", { title: "x" });      // オブジェクトは JSON
await app.form("/account?/login", { name: "ada", password: "pw" });  // アクション。Set-Cookie は覚えて次に付ける
const page = await app.page("/");                  // { status, html（ハイドレーションの印を除く）, title }
const mod = await app.module("app/routes/+page.ts");   // ビルドしたモジュール：load・actions・GET …
await mod.load(app.ctx({ path: "/users/1", params: { id: "1" }, cookies: { name: "a" } }));
await app.run("cleanup", { days: 1 });            // app/commands のコマンド：引数はコマンドラインと同じように確かめる
const c = await app.render("app/lib/Counter.wf", { start: 1 });  // jsdom の中に描画
await c.click("button");                           // type・fire・find・findAll・text・html・tick・destroy
```

- しくみ：`wingfold kit build` に `--no-hash` を足し（コンポーネントを元のパスで見つけるため）、そのビルドの `fetch` の入口（`packages/kit/src/fetch.ts`。Workers のアダプターと共通にした）を直接呼ぶ。ブラウザ用のモジュールが読む `/_wf/…` は Node のモジュールのフック（`module.registerHooks`、古い Node では `module.register`）でビルドのフォルダに向ける
- 描画したコンポーネントの `fetch("/api/…")` は、それを描画した `testApp()` に届く（Cookie も共通）ので、1 つのテストで複数のアプリやセッションを使える。イベントは `click`・`type`・`fire` で送る（要素に直接送ったイベントから始まる `fetch` は、最後に作った `testApp()` に届く）。WebAssembly のコンポーネントの `.wasm` はビルドから読む。DOM は、テストが用意したもの（happy-dom など）がなければ jsdom を使う
- `testApp({ env })` は環境変数を `process.env` に入れてからアプリを読み込む。`build: false` で既存のビルドを使う。`app`・`out`・`cwd` も指定できる
- 中身はVanilla JS（`packages/kit/test/index.js`、型は `index.d.ts`）：Node は `node_modules` の中の `.ts` の型を外さないため

## コンポーネントだけをテストする（Kit を使わない場合）

`wingfold build` したコンポーネントは、Vitest などのテストランナーで、jsdom の上にマウントして確かめられます。

```js
// vitest.config.js
export default { test: { environment: "jsdom" } };
```

```js
// tests/counter.test.js
import { expect, test } from "vitest";
import { flush, mount } from "@wingfold/runtime";
import Counter from "../dist-wf/Counter.js";

test("クリックで増える", () => {
  const el = document.createElement("div");
  document.body.append(el);
  const app = mount(Counter, el, { label: "Likes" });
  el.querySelector("button").click();
  flush();                                  // 更新をすぐ反映する
  expect(el.querySelector("button").textContent).toBe("Likes: 1");
  app.destroy();
});
```

- テストの前に `wingfold build src --out dist-wf` を走らせる（`pretest` のスクリプトにしておくとよい）
- 更新はマイクロタスクでまとめて反映されるので、確かめる前に `flush()` を呼ぶ
- 外から props を変えるテストは `mount_props` とシグナルで（[JavaScript から使う](/docs/using-from-js)）
