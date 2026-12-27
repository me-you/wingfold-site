---
description: サーバーを通さずに動かす処理を app/commands に書き、手動でも、決まった時刻でも実行できます。
---

データベースの掃除、データの取り込み、夜間の集計のように、ページや API とは別に動かす処理を**コマンド**として書けます。時刻を 1 行足せば、同じファイルが**定期実行**になります。Kit の機能です。

## 最初のコマンド

`app/commands/` にファイルを置き、`run` を export します。

```ts
// app/commands/cleanup.ts
import { command, v } from "@wingfold/kit";
import { deleteOldSessions } from "../lib/sessions.server.ts";

export const description = "Delete old sessions";

export const run = command(
  { days: v.int({ min: 1 }).default(30), dryRun: v.boolean() },
  async ({ args, signal }) => {
    const n = await deleteOldSessions(args.days, { dryRun: args.dryRun, signal });
    console.log(`${n} sessions`);
  },
);
```

```sh
wingfold kit run app                              # コマンドの一覧
wingfold kit run app cleanup --days 7 --dry-run   # 実行
wingfold kit run app cleanup --help               # 引数の説明
```

`wingfold create` で作ったアプリでは、`npm run cmd -- cleanup --days 7` でも動きます。

| export するもの | 必須 | 内容 |
|---|---|---|
| `run` | ○ | 処理の本体。引数がなければ `export async function run() { … }` でよい |
| `description` | | 一覧と `--help` に出る説明 |
| `schedule` | | 定期実行の時刻（下の「定期実行」） |

`run` が受け取るもの：

| 名前 | 内容 |
|---|---|
| `args` | 確かめ済みの引数。スキーマから型が付く |
| `signal` | Ctrl+C や SIGTERM で中断になる `AbortSignal`。中断から遅くとも 10 秒後にプロセスが終わる |
| `scheduledAt` | 定期実行の予定の時刻（`Date`）。手動なら `undefined` |

リクエストではないので、`ctx`・`hooks.ts`・`+middleware.ts` は使いません。API と共通の処理は `app/lib/*.server.ts` に書き、両方から呼びます。

## 名前と引数

- **名前はパスで決まります**：`app/commands/db/seed.ts` は `db:seed`。ファイル名とフォルダ名に使えるのは、英小文字・数字・`-` です
- `_` で始まるファイルとフォルダはコマンドになりません。共通の処理の置き場所に使えます
- 引数は `--days 7` か `--days=7`。`dryRun` は `--dry-run` と書き、配列は同じ引数を繰り返します
- 引数は `v` か、オブジェクトの Standard Schema で確かめます。合わなければ、`run` は動かず理由が出ます

```text
cleanup: --days: Must be at least 1
```

`app/commands` はサーバー専用です。中身はブラウザに届かず、ブラウザのコードから import するとビルドが止まります。

## 本番で動かす

ビルドしたアプリでは、`wingfold` の代わりに `run.js` を使います。

```sh rt=node
node dist/server/run.js cleanup --days 7
```

```sh rt=bun
bun dist/server/run.js cleanup --days 7
```

```sh rt=deno
deno run -A dist/server/run.js cleanup --days 7
```

| 終了コード | 意味 |
|---|---|
| 0 | 成功 |
| 1 | 失敗（例外） |
| 2 | 引数の誤り、またはないコマンド |
| 130・143 | Ctrl+C・SIGTERM で止まった |

データベースの接続が開いたままでも、`run` が終わればプロセスも終わります。

## 定期実行

`schedule` に、cron の書き方で時刻を書きます。

```ts
export const schedule = "0 3 * * *";   // 毎日 3:00
```

時刻は UTC です。`app/wf.json` で変えられます。

```json
{ "timezone": "Asia/Tokyo" }
```

- 5 項目は、分・時・日・月・曜日（0 が日曜）です
- 使えるのは、数字と `*`・`,`・`-`・`/` です。`MON` のような名前、`@daily`、日と曜日の両方の指定は、配置先によって読み方が違うので使えません
- 文字列をそのまま書きます（変数や式は使えません）
- 引数なしで動くようにします。必要な値には `.default(…)` を付けます

### 配置先ごとの動き

| 配置先 | すること |
|---|---|
| 自分のサーバー | `cron.js` を Web サーバーとは別に 1 つ起動する |
| Cloudflare Workers | ビルドが表示する `crons` を Wrangler の設定に書く |
| Vercel（実験的） | なし。ビルドが [Vercel Schedules](https://vercel.com/docs/schedules)（ベータ）を設定する |
| Netlify（実験的） | なし。ビルドがコマンドごとに Scheduled Function を作る |

> [!WARNING]
> Vercel と Netlify の定期実行は、実際のデプロイではまだ試していません。使う前に、それぞれの管理画面で実行されたことを確かめてください。動かないときは [Issue](https://github.com/me-you/wingfold/issues) で知らせてください。

### 自分のサーバー

```sh
node dist/server/node.js     # Web サーバー
node dist/server/cron.js     # 定期実行（起動するのは 1 つだけ）
```

- **`cron.js` は必ず 1 つだけ起動します。** Web サーバーを何台に増やしても、こちらは増やしません。2 つ起動すると、2 回ずつ動きます
- コマンドごとに別のプロセスで動かします。前の回がまだ終わっていなければ、その回は飛ばします
- `cron.js` が止まっていた間の分は、あとから動かしません
- OS の cron から `run.js` を呼ぶこともできます

### Cloudflare Workers

ビルドの最後に、必要な設定が出ます。そのまま Wrangler の設定に貼ってください。

```toml
# wrangler.toml
[triggers]
crons = ["0 18 * * *"]   # 日本時間の 3:00（UTC で書く）
```

- 設定が足りないと、ビルドが警告を出します
- 定期実行をすべてやめるときは `crons = []` と書きます。項目ごと消すと、前の設定が残ります
- Workers にはコマンドラインがないので、`schedule` のないコマンドは動かせません。本番で手動で動かしたい処理は、認証を付けた自分の API から呼びます

KV や D1 などのバインディングは、`import { env } from "cloudflare:workers"` で使えます。手元の `wingfold kit run` でも、プロジェクトに Wrangler が入っていれば（`npm install -D wrangler`）、`wrangler dev` と同じ手元のデータにつながります。`"remote": true` を付けたバインディングは**本物のデータ**につながるので注意してください。

### Vercel と Netlify

- **Vercel**：動くのは本番のデプロイだけです。開始は数分遅れることがあります。Hobby プランでは 15 分に 1 回までです
- **Netlify**：1 回の実行は 30 秒までです。動くのは公開中のデプロイだけです

## 2 回動いても困らないように書く

どの配置先でも「必ず 1 回だけ」は約束されません。まれに同じ回が 2 度動くことがあります。

- 古い行を消すような、何度動いても結果が同じ処理は、そのままで大丈夫です
- メールの送信のように 1 回だけにしたい処理は、先にコマンドの名前と `scheduledAt` を一意キーで記録し、記録できたときだけ進めます

夏時間のある地域では、時計が戻る日も、時刻を決めたコマンドは 1 回だけ動きます。時計が進んで飛ばされた時刻のコマンドは、その日は動きません。

## テスト

`app.run()` で、テストの中から実行できます。引数は、コマンドラインと同じように確かめられます。

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();
await app.run("cleanup", { days: 1 });
```

詳しくは[テスト](/docs/testing)を参照してください。

## Rust のサーバー

Rust では `app/commands/cleanup.rs` に書きます。名前・引数・終了コード・時刻の書き方は同じです。

```rust
use wingfold_server::prelude::*;

pub const DESCRIPTION: &str = "Delete old sessions";
pub const SCHEDULE: &str = "0 3 * * *";

#[derive(Deserialize)]
pub struct Args {
    /// Older than this many days
    #[serde(default = "month")]
    days: u32,
    dry_run: bool, // --dry-run。書かなければ false
}
fn month() -> u32 { 30 }

pub async fn run(cmd: Command, args: Args) -> Result<()> {
    println!("{} days", args.days);
    Ok(())
}
```

```sh
cargo run -- run cleanup --days 7   # 開発中（wingfold kit run app cleanup でも同じ）
my-app run cleanup --days 7         # 本番（アプリのバイナリに入っている）
my-app cron                         # 定期実行（起動するのは 1 つだけ）
```

- `cmd` と `args` は、使わなければどちらも省けます。`///` のコメントは `--help` に出ます
- `cmd.stopped().await` と `cmd.is_stopped()` で中断が分かります。`cmd.scheduled_at` は予定の時刻です
- UTC 以外のタイムゾーンには、OS のタイムゾーンのデータが要ります（小さいコンテナのイメージでは `tzdata` パッケージ）
- 自分でルーターを配信する `main` では、その前に `wingfold_server::command(&app).await` を呼びます
