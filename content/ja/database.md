---
description: wingfold create の雛形（SQLite・PostgreSQL・MySQL × Drizzle・Prisma、Rust は SQLx）、Docker で手元にデータベースを用意する方法、テスト用のデータベース、ランタイムごとの注意です。
---

`load`・`actions`・`+server.ts` はサーバーで動く普通の TypeScript なので、npm にあるデータベースのドライバーや ORM は何でも使えます。`wingfold create --db` は、そのうちよく使う組み合わせを、すぐ動かせる雛形として用意します。

## 雛形

```sh pm
npx @wingfold/cli create my-app --db sqlite                  # Drizzle ＋ SQLite
npx @wingfold/cli create my-app --db postgres                # Drizzle ＋ PostgreSQL
npx @wingfold/cli create my-app --db mysql --orm prisma      # Prisma ＋ MySQL
```

| | `--orm drizzle`（既定） | `--orm prisma` |
|---|---|---|
| `--db sqlite` | Drizzle ＋ libSQL（ファイル、または Turso） | Prisma ＋ `@prisma/adapter-libsql` |
| `--db postgres` | Drizzle ＋ postgres.js | Prisma ＋ `@prisma/adapter-pg` |
| `--db mysql` | Drizzle ＋ mysql2 | Prisma ＋ `@prisma/adapter-mariadb`（MySQL でも動く） |
| `--rust --db …` | SQLx（`--orm` は使えない） | — |

どの組み合わせでも、次のものが入ります。

| ファイル | 中身 |
|---|---|
| `app/lib/db.server.ts` | `db`（Drizzle か Prisma Client）。`.server.ts` なのでブラウザ側からは読み込めない |
| 表の定義 | Drizzle：`app/lib/db/schema.ts`。Prisma：`prisma/schema.prisma`（クライアントは `npm install` のときに `app/lib/generated/prisma` に作られ、Git には入れない） |
| マイグレーション | Drizzle：`db/migrations`。Prisma：`prisma/migrations` と `prisma.config.ts` |
| `app/routes/todos` | データベースを使うページの例（`load` で読み、アクションで足す・済みにする・消す） |
| `tests/db.test.ts` | データベースを使うテスト（下の「テスト」） |
| `app/wf.json` | `DATABASE_URL`（既定の値は下の表） |

| データベース | `DATABASE_URL` の既定 |
|---|---|
| SQLite | `file:local.db`（Rust は `sqlite:local.db`）。Turso なら `libsql://…` と `DATABASE_AUTH_TOKEN` |
| PostgreSQL | `postgres://postgres:postgres@localhost:5432/app` |
| MySQL | `mysql://root:root@localhost:3306/app?allowPublicKeyRetrieval=true`（Rust は `?` から後ろなし） |

PostgreSQL・MySQL の既定の値は、下の「Docker で手元にデータベースを用意する」の設定に合わせてあります。本番では環境変数 `DATABASE_URL` で接続先を渡します。

> [!WARNING]
> `allowPublicKeyRetrieval=true` は、TLS なしで MySQL 8 以降にログインするための設定です。手元のデータベースだけで使い、本番では外して TLS で接続してください。0.3.0 以前に作ったアプリで `caching_sha2_password` のエラーが出るときは、`app/wf.json` と `drizzle.config.ts`（Prisma は `prisma.config.ts`）の既定の接続先に足します。

### コマンド

| | Drizzle | Prisma |
|---|---|---|
| マイグレーションを当てる | `npm run db:migrate` | `npm run db:deploy` |
| 表を変えたあと | `npm run db:generate`（マイグレーションを作る）→ `npm run db:migrate` | `npm run db:migrate`（`prisma migrate dev`：作って当て、クライアントも作り直す） |
| 中身を見る | `npm run db:studio` | `npm run db:studio` |
| `npm run dev` の前 | マイグレーションを自動で当てる（`predev`） | 同じ（`predev`） |

Rust の雛形では、`db/migrations/*.sql` がバイナリに埋め込まれ、起動時にまだ当たっていないものだけを当てます。

## Docker で手元にデータベースを用意する

PostgreSQL と MySQL は、アプリより先にデータベースを起動しておきます。Docker なら、雛形の既定の `DATABASE_URL` のまま動く設定は次のとおりです。

```sh
# PostgreSQL
docker run -d --name app-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=app -p 5432:5432 postgres:17

# MySQL
docker run -d --name app-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=app -p 3306:3306 mysql:8.4
```

いつも同じ設定で起動するなら、アプリのフォルダに `compose.yaml` を置いて `docker compose up -d` で起動します（使うほうだけ残します）。

```yaml
# compose.yaml
services:
  postgres:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: app
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
  mysql:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: app
    ports: ["3306:3306"]
    volumes: [mysqldata:/var/lib/mysql]
volumes:
  pgdata:
  mysqldata:
```

- データは名前付きのボリューム（`pgdata`・`mysqldata`）に残ります。消して最初からやり直すときは `docker compose down -v`
- MySQL は起動してから接続を受け付けるまで数十秒かかることがあります。最初の `npm run dev` でつながらないときは、少し待ってからもう一度
- パスワードは手元で使うためのものです。本番のデータベースには使いません

## テスト

| データベース | `tests/db.test.ts`（Rust は `src/tests.rs` の `todos`） |
|---|---|
| SQLite | テストのたびに新しいファイル（Rust はメモリ上の DB）にマイグレーションを当てて使う。`local.db` には触らない |
| PostgreSQL・MySQL | 環境変数 `TEST_DATABASE_URL` のデータベースを使う。マイグレーションを当て、`todos` を空にしてから動く。ないときはテストを飛ばす |

テスト専用のデータベースは、開発用とは別に作ります（中身が消されるため）。上の `docker run` で起動したなら次のとおりです（compose なら `docker exec app-postgres` を `docker compose exec postgres` に、`docker exec app-mysql` を `docker compose exec mysql` に）。

```sh
# PostgreSQL
docker exec app-postgres createdb -U postgres app_test
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/app_test npm test

# MySQL
docker exec app-mysql mysql -uroot -proot -e "CREATE DATABASE app_test"
TEST_DATABASE_URL="mysql://root:root@localhost:3306/app_test?allowPublicKeyRetrieval=true" npm test
```

Rust の雛形も同じ環境変数で動きます（`TEST_DATABASE_URL=… cargo test`）。テストのファイルを並べて動かす方法と、アプリの呼び出し方は[テスト](/docs/testing)を参照。

## 置き方の決まり

- 接続は `app/lib/db.server.ts` のような **`.server.ts`** に置く。ブラウザ側のコードから読み込むとビルドがエラーになるので、接続先や SQL がブラウザに届くことはない
- 表の定義（`app/lib/db/schema.ts`）はブラウザ側から型だけを読み込める（`import type { Todo } from …`）。型の読み込みはビルドで消え、ORM がブラウザに送られることはない
- 接続先は `app/wf.json` の環境変数にする。`"public": true` を付けなければ、値はサーバーの起動時に読まれ、ブラウザには出ない
- 使うのは `load`・`actions`・`+server.ts` から。ページのコンポーネント（`.wf`）からは直接使わない

## 雛形を使わずに足す

すでにあるアプリには、雛形と同じファイルを足します。中身は `wingfold create` で作ったアプリから写すのがいちばん確実です。たとえば PostgreSQL を Drizzle で使うなら次のとおりです。

```sh pm
npm install drizzle-orm postgres
npm install -D drizzle-kit
```

```ts
// app/lib/db.server.ts
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "../$env.server.ts";
import * as schema from "./db/schema.ts";

export const client = postgres(env.DATABASE_URL);
export const db = drizzle(client, { schema });
export { schema };
```

Kysely や、ドライバーをそのまま使う形でもかまいません。

## ランタイムごとの注意

| ランタイム | 使えるもの |
|---|---|
| Bun・Node.js・Deno | 雛形のドライバー（libSQL・postgres.js・mysql2・Prisma のアダプター）がそのまま動く |
| Cloudflare Workers | TCP で長くつなぎっぱなしにするドライバーは向かない。PostgreSQL・MySQL なら Cloudflare の Hyperdrive を通すか、HTTP で接続するドライバー（Neon の `drizzle-orm/neon-http` など）を使う。SQLite なら Turso（libSQL）か Cloudflare D1 |
| Rust サーバー | SQLx（`wingfold create --rust --db sqlite\|postgres\|mysql`） |

## SPA やコンポーネントとして使う場合

ブラウザから直接データベースにはつなげない。SPA ルーターの `load` やコンポーネントからは、API（Kit の `+server.ts` や、すでにあるバックエンド）を `fetch` で呼ぶ。
