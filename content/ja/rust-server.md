---
description: Kit のサーバー側（load・API・サーバーレンダリング）を Rust で書けます。ブラウザ側は同じです。
---

Wingfold Kit のサーバー側（`load`・API・サーバーレンダリング）は Rust でも書ける。ブラウザで動く部分（コンポーネントの JS・WebAssembly、ルーター、ハイドレーション）は TypeScript 版と同じものを使う。TypeScript 版（Node・Bun・Deno・Workers・Vercel・Netlify）はこれまでどおり使えて、Rust 版はもう 1 つの選び方。1 つのアプリの中では混ぜない（`+page.ts` と `+page.rs` を両方置くとビルドで止まる）。

| | TypeScript のサーバー | Rust のサーバー |
|---|---|---|
| UI の書き方 | `.wf` | `.wf`（`<script>` は TypeScript のまま） |
| ブラウザ側 | JS / WebAssembly | 同じ |
| サーバーの処理（`load`・API・アクション） | TypeScript | Rust |
| サーバーレンダリング | JavaScript で描く | コンポーネントを Rust に変換して描く（同じ HTML。変換できない書き方は WF601） |
| データベースの雛形 | Drizzle / Prisma | SQLx |
| 実行環境 | Node.js・Bun・Deno・Cloudflare Workers・Vercel・Netlify | 1 つのネイティブのバイナリ（Docker・Shuttle など） |
| 必要な開発環境 | Node.js などと npm | Rust（`cargo`） |

迷ったら TypeScript のサーバーから始めてください。Rust の資産を使いたいとき、サーバーをネイティブのバイナリとして動かしたいときは Rust のサーバーを選べます。画面は TypeScript の Kit、API だけを Rust、という組み合わせもできます（下の「TypeScript の Kit と組み合わせる」）。


アプリは普通の Cargo のプロジェクトで、`build.rs` が Wingfold のコンパイラ（`wingfold_build`）を呼ぶ。`wf` コマンドも npm も要らず、`cargo build` で 1 つのバイナリになる（クライアントのファイルも中に入る）。例は `examples/kit-app-rs`。

```sh
wingfold create my-app --rust       # Cargo.toml・build.rs・src/main.rs・Dockerfile・例のページと API・AGENTS.md
wingfold create my-app --shuttle    # Shuttle 用（#[shuttle_runtime::main]。shuttle deploy で載る）
cd my-app && cargo run              # http://localhost:3000
wingfold kit dev app                # 変更を見て cargo でビルドし直し、サーバーを入れ替えてページを読み直す（約 1 秒）
```

crate は crates.io から、`wingfold` コマンドと同じバージョンを使う。ほかから取るときは `--wingfold-version <版>`、`--wingfold-git <url>`（環境変数 `WF_GIT` でも可）、手元のチェックアウトなら `--wingfold-path <dir>`。データベース付きは `--db sqlite`・`--db postgres`・`--db mysql`（上の「データベース付きで作る」）。

```rust
// build.rs
fn main() {
    wingfold_build::app("app").title("My app").build();
}

// src/main.rs
wingfold_server::include_app!(); // build.rs が作ったコード（app() とルートのモジュール）

#[tokio::main]
async fn main() -> std::io::Result<()> {
    wingfold_server::serve(app()).await // PORT（既定 3000）で待ち受ける。axum の Router が欲しければ wingfold_server::router(app())
}
```

ページは `+page.wf` と `+page.rs`。決まった名前の関数（`load`・`title`・`meta`）を書くだけで、マクロは使わない。

```rust
// app/routes/users/[id]/+page.rs
use wingfold_server::prelude::*;

#[derive(Serialize)]
pub struct Data { pub id: i32, pub name: String }

pub async fn load(ctx: &mut Ctx) -> Result<Data> {
    let id: i32 = ctx.param("id")?; // 数でなければ 404
    let u = crate::db::user(id).await.ok_or_else(|| error(404, "ユーザーがいません"))?;
    Ok(Data { id: u.id, name: u.name.clone() })
}

pub fn title(data: &Data) -> String { format!("{} さん", data.name) }
```

```svelte
<!-- app/routes/users/[id]/+page.wf -->
<script lang="ts">
  import type { Data } from "./$types"   // build.rs が Rust の構造体から作る
  let { data }: { data: Data } = $props()
</script>

<h1>{data.name}</h1>
```

- **型**：`build.rs` が `+page.rs`・`+layout.rs` の構造体を syn で読み、そのフォルダの `$types.ts` を書く（`+layout.rs` の `Data` は `LayoutData`）。`#[serde(rename_all・rename・skip)]` を反映する。`$types` の型を使うコンポーネントは、Rust の構造体をそのまま受け取る（JSON を通さない）。コンポーネントに `{ … }` で書いた型でもよい（そのときは JSON を通してコンポーネントの構造体に入れる）
- **API**：`+server.rs` に `get`・`post`・`put`・`patch`・`delete`。引数は `&mut Ctx`・`Query<T>`・`Json<T>`・`Form<T>`・`Path<T>` を好きな順で。戻り値は文字列・`Json(…)`・`()`（204）・`Reply`、またはそれらの `Result`。合わない入力は 400（TypeScript 版と同じ `{ "error": "invalid", "where", "issues": [{ "path", "message" }] }`）
- **型付きクライアント**：`app/$api.ts` も `+server.rs` の引数と戻り値の型から作る。使い方は TypeScript 版と同じ（`api("/api/hello").GET({ query: { name: "Wingfold" } })`、型が合わなければ tsc が止める）
- **フォームのアクション**：`+page.rs` の `pub mod actions { pub fn default(ctx: &mut Ctx, Form(f): Form<Signup>) -> Result<Welcome> … }`。`?/login` で名前付きのアクション。戻り値はページの `form` に入り、`fail(409, v)` はその状態で、`redirect` は 303 で返す。ページを読み直さずに送るのも TypeScript 版と同じ
- **入力の検証**：型（serde）に合わない項目は、最初の 1 つだけでなく全部にメッセージ（英語）を付けて 400（`form.errors`・`form.values` でページに出す。enum は選べる値を、`#[serde(default)]` は省略を、`wingfold_server::checkbox` はチェックボックスを表す）。型で書けない決まりは `Issues` で足す（`v.check(ok, "name", "2〜20 文字で") … v.done()?`）
- **フックとミドルウェア**：`app/hooks.rs` と `+middleware.rs` の `pub async fn handle(ctx: &mut Ctx, next: Next) -> Result<Reply>`。`next.run(ctx).await` の前後に書く。そのリクエストだけの値は `ctx.set_local(v)` / `ctx.local::<T>()`。定番のヘッダーは `wingfold_server::security_headers(ctx, next)`
- **型付きの環境変数**：`app/wf.json` の `"env"`（TypeScript 版と同じ書き方）から `Env` 構造体を作り、起動時に確かめる（`crate::env().NAME`。合わない値があると理由を出して止まる）。`public` の値はビルド時に決まり、ブラウザの `app/$env.ts` と同じ
- **エラーとリダイレクト**：`Err(error(404, "…"))`・`Err(redirect(303, "/"))`。`?` で返せる。ほかのエラーは 500（中身はサーバーのログにだけ出る）。エラーページ（`+error.wf`）はレイアウトの中に出る
- **Cookie・ヘッダー**：`ctx.cookies().get / set / delete`（HttpOnly・SameSite=Lax・localhost 以外は Secure が既定）、`ctx.set_header`
- **コマンドと定期実行**：`app/commands/cleanup.rs` に書き、`my-app run cleanup` で動かす。定期実行は `my-app cron`（[コマンドと定期実行](/docs/commands)）
- **そのほか**：レイアウト（`+layout.rs` の `load`・`title`・`meta`）、`<head>` の `meta()`・`links()`・`scripts()`・`jsonld()`（`json!({ … })` を返す）、ページ移動のデータ要求（`x-wf-data`）、ハッシュ付きのクライアントのファイル（1 年キャッシュ、brotli・gzip）、`app/static`、別サイトからのフォーム送信の拒否（CSRF）

コンポーネントの描画：コンポーネントの `<script>` は TypeScript のまま、サーバーで要る部分（props・`$state` の最初の値・`$derived`・テンプレートとそこから呼ぶ関数）だけをコンパイル時に Rust にする（`crates/wingfold_rs`）。対応している書き方では TypeScript のサーバーと同じ HTML を出す（`e2e/rs-ssr.test.mjs` が 31 例で 1 バイトずつ比べて確かめている）。数の書き方も JS と同じ（`1e21`・`-0`・`toFixed` など）。`$context`、`{#each}`・`{:then}` の分割代入、要素やコンポーネントへの `{...obj}`、`Date`（`toLocaleDateString("ja-JP")` などの書式化を含む。書式が JS と同じになるのは ja・en-US・en-GB・de・fr・es・it・pt-BR・ko・zh-CN・zh-TW）、`localeCompare`、表のコンポーネント（`@wingfold/runtime/table`）も写せる。Rust にできない書き方（`Promise`・配列の `[...a]`・`toLocaleDateString` の書式オプション・`.wf.ts` から import した型など）はビルドで止まり（WF601）、理由と書き換え方を出す。`wingfold rs <file.wf>` で、コンポーネントがどんな Rust になるかを見られる。`Record<string, T>`（`HashMap`）と、条件の中の `a && b` も写せる。

ブラウザだけで描くコンポーネント：`<script lang="ts" ssr="client">` と書くと、サーバーはそのコンポーネントの場所を空けておき、ブラウザがハイドレーションの途中でそこに描く（`window` など、サーバーにないものを使うコンポーネントに。中身は検索エンジンに届かない）。TypeScript のサーバーでも同じ。

速さ（`e2e/bench-server/run-rs.mjs`、同じ 4 つのルート、oha の 64 接続、4 コアの Linux（aarch64）の VM で負荷をかける側と同居、2026-12-20 に計測）：

| 実行環境 | サーバー | / | /json | /users/42 | /page/7 | /page/7 の p99 | 最大メモリ |
|---|---|---:|---:|---:|---:|---:|---:|
| Node | wingfold kit（TypeScript） | 109,067 | 105,701 | 101,788 | 60,881 | 2.02 ms | 97 MB |
| Bun | wingfold kit（TypeScript） | 316,251 | 303,888 | 300,305 | 100,564 | 1.22 ms | 71 MB |
| Rust | wingfold kit（Rust） | 440,856 | 452,756 | 452,100 | 330,159 | 0.77 ms | 8 MB |

（毎秒の処理数。2 回測った良いほう。`/page/7` は 20 行の一覧を描くページで、Rust は Node の 5.4 倍・Bun の 3.3 倍。メモリは Node の約 1/12。3 つを同じ回で測った値で、[パフォーマンス](/docs/performance)の表とは測った回が違うため、TypeScript 版の値は一致しない）

ほかの Rust のサーバーとの比較（同じルート・同じ内容。`e2e/bench-server/rs-others` を `cargo build --release` してあれば `run-rs.mjs` が一緒に測る）：

| サーバー | / | /json | /users/42 | /page/7 | /page/7 の p99 |
|---|---:|---:|---:|---:|---:|
| wingfold kit（Rust） | 440,856 | 452,756 | 452,100 | 330,159 | 0.77 ms |
| axum（手書きの HTML） | 459,572 | 443,186 | 453,460 | 325,814 | 0.58 ms |
| actix-web（手書きの HTML） | 590,973 | 604,914 | 576,925 | 369,475 | 1.90 ms |
| axum ＋ Leptos 0.8 の SSR | 492,094 | 468,010 | 457,331 | 165,708 | 0.74 ms |
| axum ＋ Dioxus 0.7 の SSR | 463,509 | 465,499 | 465,756 | 105,835 | 1.19 ms |

（上の表と同じ回。ページは Wingfold が手書きの axum と並び、Leptos の約 2.0 倍・Dioxus の約 3.1 倍。手書きの actix-web は約 1.1 倍速い。Wingfold のページはハイドレーション用の目印と `Link` ヘッダーの分だけ大きく（3,722 バイト、ほかは約 2.9 KB）、ルーティング・`load`・データの JSON 化まで Kit 全体を通る。Leptos・Dioxus はコンポーネントの描画だけを axum の中で呼んだもので、実際のアプリはルーターやハイドレーションの分だけ遅くなる見込み。以前の 2 コアのマシン（このページが約 70,000）では、`WF_RUNTIME=per-core` と `mimalloc` 機能（下記）で約 78,000、ページのキャッシュ（`pub const CACHE`）から返すと約 110,000）

配置：Docker（雛形の `Dockerfile`。Rust のイメージでビルドし、バイナリ 1 つを小さなイメージに）、Leapcell（ビルドのコマンド `cargo build --release`、起動 `./target/release/<名前>`、`PORT` で待ち受け）、Shuttle（`--shuttle` の雛形。`build.rs` の中で Wingfold のビルドが走るので `cargo build` だけの Shuttle でも動く）、VPS（バイナリを置いて起動）。Shuttle の雛形はコンパイルまで確かめた（実際の配置はまだ）。

実行環境：既定では tokio のマルチスレッドの実行環境で動く。`WF_RUNTIME=per-core` を設定すると、コアごとに単一スレッドの実行環境を立て（数は `WF_THREADS`、既定はコア数）、それぞれが接続を受ける（Unix は SO_REUSEPORT、それ以外は 1 つのソケットを共有）。ほかは何も変わらない（コード、`cargo run`、`wingfold kit dev` とも同じ）。毎秒のリクエスト数は上がりうるが、混んだスレッドをほかのスレッドが手伝わないため、遅い側の応答は遅くなる（以前の 2 コアのマシンで、`/` は約 +8%、`/page/7` は約 +2%、`/page/7` の p99 は 2.6 → 3.8 ms）。スレッドを止める処理（`std::thread::sleep` や長い計算）は、既定の実行環境のワーカーと同様に、そのスレッドの接続をすべて待たせる。`tokio::task::spawn_blocking` に移すこと（`block_in_place` は単一スレッドの実行環境ではパニックになる）。

メモリの割り当て器：アプリの Cargo.toml で `wingfold_server = { …, features = ["mimalloc"] }` とすると、mimalloc がプログラムの割り当て器になる（雛形の Cargo.toml にコメントで書いてある）。ページの毎秒のリクエスト数が数 %〜1 割ほど上がる（以前の 2 コアのマシンで、`/page/7` は 64 接続で +3%、1 コアで +10%、`WF_RUNTIME=per-core` と合わせて約 +18%）。ほかのルートはほぼ同じ。メモリも変わらない（Linux の Transparent Huge Pages を使わずにビルドする。使うと速さは変わらずメモリが約 2 倍になる）。ビルドに C コンパイラが要る。自分で `#[global_allocator]` を置くアプリでは使わない。

## TypeScript の Kit と組み合わせる（画面は TypeScript、API は Rust）

画面とサーバーレンダリングは TypeScript の Kit に、API は Rust のサーバーに分けられる。サーバーを 2 つ動かし、Kit が `/api` への要求を Rust のサーバーに回す。コンポーネントを Rust に変換しないので、Rust のサーバーレンダリングの制限（WF601）も関係ない。

```json
// web/app/wf.json（TypeScript の Kit）
{
  "env": { "API_URL": { "type": "url", "default": "http://localhost:4000" } },
  "proxy": { "/api": "API_URL" }
}
```

```rust
// api/build.rs（Rust のサーバー。PORT=4000 で起動する）
fn main() {
    wingfold_build::app("app").api_client("../web/app/$backend.ts").build();
}
```

```ts
// web/app/routes/+page.ts
import { api } from "../$backend.ts";

export async function load() {
  return await api("/api/hello").GET({ query: { name: "Wingfold" } });
}
```

- `"proxy"`：前置きのパスの下で、Kit のアプリにルートがない要求を、そのまま指定のサーバーに送る。パス・クエリ・本文・ヘッダーはそのままで、`x-forwarded-host`・`x-forwarded-proto`・`x-forwarded-for` を足す。Kit 自身のルート（`+server.ts` など）が先。値は `"env"` の環境変数の名前（公開しないもの）か、`http://…` の URL
- 別のサイトからのフォーム送信は、Kit が送る前に 403 で断る。通したものは `sec-fetch-site: same-origin` を付けて送るので、Rust 側の CSRF の確認も通る
- 送り先が答えないときは 502
- `api_client`：Rust の `+server.rs` から作る型付きクライアント（`app/$api.ts` と同じもの）を、TypeScript のアプリにも書き出す。`cargo build` のたびに書き直す（そのファイルは手で直さない）。ブラウザでは Kit の proxy を通り、サーバー（`load`）では `API_URL` に直接つなぐ
- サーバー（`load`）から呼ぶときは、ブラウザの Cookie は付かない。ログインが要る API は、`fetch` で必要なヘッダーを付けて呼ぶ
- 開発中：Rust のサーバー（`PORT=4000 cargo run`）と、Kit の `wingfold kit dev app` をそれぞれ起動する
- 本番：2 つのサーバーを動かし、`API_URL` で Rust のサーバーの場所を渡す。Rust のサーバーは外に公開せず、Kit からだけ届くようにしてもよい

## TypeScript 版にある残りの機能

TypeScript 版の Kit にある機能は、これで Rust 版にもひととおりそろった。書き方は Rust に合わせてあるが、決まりごと（Cookie の形式、ストリーミングの送り方、`wf.json` の書き方）は TypeScript 版と同じ。

- **セッション**：`Sessions<T>` が、暗号化した Cookie にセッションを入れる。形式は `@wingfold/kit` の `session()` と同じ（AES-256-GCM と HKDF-SHA256）。だから TypeScript のサーバーが作った Cookie を Rust で読めるし、その逆もできる。両方向とも e2e で確かめた。使える操作は次のとおり。
  - `read`
  - `require`（いなければ 401）
  - `require_or_redirect`
  - `set`
  - `touch`
  - `destroy`

  合言葉は複数並べられる（`with_secrets`）ので、入れ替えるときも古い Cookie をそのまま読める。パスワード用に `hash_password` と `verify_password` もある（PBKDF2。形式は TypeScript 版の `hashPassword` と同じ）。
  ```rust
  pub static AUTH: LazyLock<Sessions<User>> = LazyLock::new(|| Sessions::new(&crate::env().SESSION_SECRET));
  // ログイン：AUTH.set(ctx, &user)?;   いまの人：AUTH.require(ctx)?;   ログアウト：AUTH.destroy(ctx);
  ```
- **ストリーミング**：`Data` の項目を `Defer<T>` にすると、ページを先に送り、その値はできたときに後から送る。`Defer::new(async move { … })` で作る。
  - コンポーネントの側は TypeScript 版と同じ `{#await data.posts}`。待っている間の部分をサーバーが描く。
  - 値は、ページの後ろに `<script>` として流れてくる。
  - ページ移動のデータ要求には、NDJSON で 1 行ずつ届く。
  - `Err(error(503, "…"))` を返すと、失敗の側（`{:catch}`）に出る。
  - `$types.ts` の型は `Promise<T>` になる。
- **ページのキャッシュ**：`+page.rs` か、いちばん近い `+layout.rs` に `pub const CACHE: Cache = Cache { max_age: 60, stale_while_revalidate: 600, vary: &[] };` と書く。
  - 期限の内側にあるページは、メモリから返す（`x-wf-cache: hit`）。
  - 期限を過ぎても、`stale_while_revalidate` の間は古いページをすぐに返し、裏で描き直す。
  - 決まりは TypeScript 版と同じ。Cookie を読んだページは、Cookie を持たない人にだけ使い回す。アクションが成功すると、そのページを捨てる。
  - 手で捨てるときは `wingfold_server::cache::invalidate(Some("/path"))`。
- **事前レンダリング**：`pub const PRERENDER: bool = true;` と書いたページは、起動時に 1 度だけ描き、あとはずっとメモリから返す。
  - `[id]` のようなパラメーターがあるページは、`pub fn entries() -> Vec<Vec<(String, String)>>` で、描くページを並べる。
  - `<バイナリ> --prerender <dir>` は、そのページとクライアントのファイルをフォルダに書き出す。書き出すのは `about.html` と `about/__data.json`。静的なホストにそのまま置ける。
- **多言語**：`app/wf.json` の `"i18n": { "locales": ["ja", "en"], "default": "ja" }` と、`app/i18n/<言語>.json` で設定する（書き方は TypeScript 版と同じ）。
  - 言語はパスの先頭で決まる（`/en/users/1`）。
  - コンポーネントでは `import { t, href, n } from "../$i18n.ts"` を使う。複数形、数の書き方、言語付きのリンクを Rust の描画でもそのまま出す。
  - サーバーのコードでは `ctx.t("users.posts", &[("count", 2.into())])` と `ctx.locale()` を使う。
  - `<html lang>` も言語に合わせる。
- **WebSocket**：`+socket.rs` に `open(ws)`・`message(ws, m: T)`・`close(ws)` を書く。
  - 部屋は `ws.subscribe(topic)` と `publish(topic, &v)` で作る。
  - 型 `T` に合わないメッセージには、自動で `{ "error": "invalid", "issues": [...] }` を返す。
  - つながる前に、別のサイトからの接続を断る。フックとミドルウェアもその前に通る。
  - `pub type Out` と `pub type Query` を書くと、`app/$api.ts` の `socket("/chat/:room")` に型が付く（TypeScript 版と同じ使い方）。
- **OpenAPI**：`app/wf.json` に `"openapi": { "title", "version", "docs": "/api-docs" }` と書く。すると、`+server.rs` の引数と戻り値の型から、ビルド時に OpenAPI 3.1 の文書を作る。
  - `///` のコメントは説明になる。
  - `src/` の構造体（`crate::auth::User` など）も、`use` をたどって型にする。
  - `/openapi.json` で文書を、`docs` で指定したパスで Swagger UI を出す。
- **ファイルのアップロード**：`ctx.multipart().await?` で受け取る（`m.file("file")` と `m.field("note")`）。ファイルには `file_name`・`content_type`・`data` がある。
  - `Form<T>` は multipart の送信も受け付ける。
  - 別のサイトからの送信は、ほかのフォームと同じく 403 で断る。
- **テストの道具**：`wingfold_server::test::TestApp::new(app())` を使うと、サーバーを起動せずに本物のルートを通せる。
  - `get` と `data`（データ要求）
  - `post_json` と `post_form`
  - `delete` と `request`
  - Cookie は覚えていて、次のリクエストで送る。
  - 返事は `.status`・`.text()`・`.json()`・`.header()`・`.props()`（ページに渡した props）で調べる。
  - 雛形にも `src/tests.rs` があるので、`cargo test` ですぐ試せる。
- **まとめてテスト**：`wingfold test` は、コンポーネントなどのテストと `cargo test` を続けて動かす（[テスト](/docs/testing)）。

型付きの環境変数と組み合わせた例が、`examples/kit-app-rs` にある。中身は、ログイン（`/api/login`・`/api/me`）、`/users/[id]` の投稿のストリーミング、`/stats` のキャッシュ、`/about` の事前レンダリング、`/en` の英語、`/chat/[room]` のチャット、`/api/upload`、`/api-docs`、そして `src/tests.rs` のテスト。

まだないもの：実際の Shuttle と Leapcell への配置（雛形はある）。コンポーネントの中の `Promise` は、`Defer` の値を受け取る `{#await}` だけが写せる。
