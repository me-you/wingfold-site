---
description: wingfold test で、コンポーネント・ページ・API・Rust のサーバーをまとめてテストします。
---

`wingfold test` は、プロジェクトのテストをまとめて動かすコマンドです。テストは Node.js に付いている `node:test` で書きます。`.wf` のコンポーネントは、前もってビルドせずにそのまま import できます。

```sh pm
npm install -D jsdom
npx wingfold test
```

`wingfold create` で作ったアプリには最初から入っていて、`npm test` で動きます。Node.js 22.18 以上が必要です。

## コンポーネントのテスト

`render` でコンポーネントをページ（jsdom）に描き、クリックや入力を送って、表示を確かめます。

```ts
// tests/counter.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "@wingfold/runtime/testing";
import Counter from "../src/Counter.wf";

test("クリックで 1 増える", async () => {
  const c = await render(Counter, { start: 1 });
  await c.click("button");            // type・fire・find・findAll・text・html・tick・destroy
  assert.equal(c.text, "Clicks: 2");
});
```

- コンポーネント・`.wf.ts`・TypeScript を読み込めます。スタイルのファイルは空に、アセット（`logo.svg`）はそのアドレスになります。import の拡張子は省けます
- コンポーネントの `fetch` に答えるには、テストの中で `globalThis.fetch` を差し替えます。ファイルが終わると元に戻ります
- Vite の設定の別名やプラグインは効きません。使っているプロジェクトは、[Vitest](#vitest-で使う)でテストします

## 動かし方

```sh
wingfold test                       # プロジェクトの *.test.ts / .mts / .js / .mjs すべて
wingfold test tests/users.test.ts   # ファイルかフォルダ
wingfold test --frontend            # コンポーネントを描画するテストだけ
wingfold test --backend             # それ以外だけ：リクエスト、ページ、load、アクション、コマンド
wingfold test --watch               # 変更のたびに動かす
wingfold test --name "sign in"      # テスト名で絞る。--name "/^sign/i" も可
```

- `--frontend` は `render(…)` を呼ぶテスト、`--backend` はそれ以外のテストを動かします。1 つのファイルに両方があっても、テストごとに分かれます
- 補助の関数を通して描画するテストは、バックエンドの扱いになります。ファイルの先頭に `// @wingfold-test frontend`（または `backend`）と書くと、ファイル全体の扱いを決められます
- `--workers <n>` は同時に動かす数、`--reporter <名前>` は結果の形式（`spec`・`dot`・`tap`・`junit`）です。ほかのオプションは [CLI リファレンス](/docs/cli)にあります
- 終了コードは、0 が全部成功、1 が失敗したテストあり、2 が動かせなかったとき（ビルドのエラー、テストのファイルがない、`--name` に合うテストがない）です

## ファイルごとに元に戻るもの

ファイルごとにプロセスを作る代わりに、少ないプロセスで 1 ファイルずつ順に動かします。それでも、どのファイルもまっさらな状態から始まります。

| 元に戻すもの | 方法 |
|---|---|
| プロジェクトとアプリのモジュール（ストア、変数、DB の接続） | ファイルごとに読み直す |
| `document`・`window`・`localStorage` | 描画するファイルごとに新しいページ |
| ファイルの一番上の `before`・`beforeEach` など | そのファイルのテストだけに効く |
| `process.env`・現在のフォルダ・`node:test` のモック | ファイルの前の状態に戻す |

自分で `globalThis` に置いたものと、npm パッケージの中の状態は残ります。困るファイルは、先頭のコメント `// @wingfold-test isolate` で別のプロセスにできます。`--isolate` を付けると、全ファイルが別々のプロセスになります。

## Kit のアプリのテスト

`testApp()` は、アプリを**本番と同じビルドのまま、テストのプロセスの中で**呼びます。サーバーもポートも使わないので速く、並べて走らせても衝突しません。

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();                       // wingfold kit build app --no-hash を .wf の中へ（1 回だけ）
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
- Bun で jsdom 31 を使うには Bun 1.5 以上が要る。Bun 1.4 では `render()` が `undiciInterceptors.decompress is not a function` で失敗する。Bun を上げるか、jsdom 30 を使う
- `testApp({ env })` は環境変数を `process.env` に入れてからアプリを読み込む。`build: false` で既存のビルドを使う。`app`・`out`・`cwd` も指定できる
- 中身はVanilla JS（`packages/kit/test/index.js`、型は `index.d.ts`）：Node は `node_modules` の中の `.ts` の型を外さないため

## Rust のサーバー

Rust のサーバーでは、テストのファイルのあとに `cargo test` も動きます。

- 新しいアプリには、コンポーネントの `tests/counter.test.ts` と、Rust の `src/tests.rs` が入っています。最初に `npm install` を 1 度実行します
- テストのファイルの `testApp()` は、サーバーのプログラムをファイルごとに起動します。`app.get`・`app.page`・コンポーネントの `fetch("/api/…")` は、Rust のコードに届きます
- `load`・アクション・コマンドは、Rust でテストします（[Rust のサーバー](/docs/rust-server)）
- `--frontend` は描画するテストだけ、`--backend` は `cargo test` とそれ以外のテストを動かします。ファイルを指定したときは、そのファイルだけです

## データベースのテストを並べて動かす

`TEST_DATABASE_URL` があるときは、同じデータベースを使うため、テストのファイルを 1 つずつ動かします。並べて動かすには、番号ごとにデータベースを分け、`--workers` で数を指定します。環境変数 `WF_TEST_WORKER` は 1 から `--workers` までの番号で、同時に動くほかのプロセスとは重なりません。

```ts
// tests/database.ts：このプロセスの DATABASE_URL。テストの before() で使う
import postgres from "postgres";

export async function testDatabase(): Promise<string> {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname += `_${process.env.WF_TEST_WORKER ?? 1}`;
  const admin = postgres(process.env.TEST_DATABASE_URL!);
  await admin.unsafe(`CREATE DATABASE "${url.pathname.slice(1)}"`).catch((e) => {
    if (e.code !== "42P04") throw e; // （もうある）
  });
  await admin.end();
  return url.href;
}
```

## CI で動かす

```sh
wingfold create my-app --ci github   # 確認とテストをする GitHub Actions のワークフローも作る
```

- `--db` を付けると、ワークフローにそのデータベースも入ります
- ほかの CI では、`npm ci` と `npm test` だけで動きます
- `--frontend` と `--backend` を合わせると、全テストがちょうど 1 回ずつ動きます。2 つのジョブに分けられます
- GitHub Actions では、失敗したテストがプルリクエストの該当の行に表示されます

## Vitest で使う

`render` は、[`@wingfold/vite`](/docs/bundlers) を入れた Vitest でも同じように使えます。`environment: "jsdom"` を指定してください。ないと、コンポーネントがサーバー用にコンパイルされ、描画できません。

```js
// vitest.config.js
import { defineConfig } from "vitest/config";
import wingfold from "@wingfold/vite";

export default defineConfig({ plugins: [wingfold()], test: { environment: "jsdom" } });
```

```ts
// tests/counter.test.ts
import { expect, test } from "vitest";
import { render } from "@wingfold/runtime/testing";
import Counter from "../src/Counter.wf";

test("クリックで 1 増える", async () => {
  const c = await render(Counter, { start: 1 });
  await c.click("button");
  expect(c.text).toBe("Clicks: 2");
});
```

`testApp()` も、`node --test`・Vitest・Bun のテストから使えます。
