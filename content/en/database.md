---
description: "The templates of wingfold create (SQLite, PostgreSQL and MySQL with Drizzle or Prisma; SQLx for Rust), a local database with Docker, test databases, and notes per runtime."
---

`load`, `actions` and `+server.ts` are ordinary TypeScript running on the server, so any database driver or ORM from npm works. `wingfold create --db` sets up the common combinations as templates that run right away.

## Templates

```sh pm
npx @wingfold/cli create my-app --db sqlite                  # Drizzle + SQLite
npx @wingfold/cli create my-app --db postgres                # Drizzle + PostgreSQL
npx @wingfold/cli create my-app --db mysql --orm prisma      # Prisma + MySQL
```

| | `--orm drizzle` (default) | `--orm prisma` |
|---|---|---|
| `--db sqlite` | Drizzle + libSQL (a file, or Turso) | Prisma + `@prisma/adapter-libsql` |
| `--db postgres` | Drizzle + postgres.js | Prisma + `@prisma/adapter-pg` |
| `--db mysql` | Drizzle + mysql2 | Prisma + `@prisma/adapter-mariadb` (works with MySQL too) |
| `--rust --db …` | SQLx (`--orm` does not apply) | — |

Every combination adds:

| File | Contents |
|---|---|
| `app/lib/db.server.ts` | `db` (Drizzle or Prisma Client). A `.server.ts` file, so the browser's code cannot import it |
| The tables | Drizzle: `app/lib/db/schema.ts`. Prisma: `prisma/schema.prisma` (the client is generated into `app/lib/generated/prisma` by `npm install`, and kept out of Git) |
| Migrations | Drizzle: `db/migrations`. Prisma: `prisma/migrations` and `prisma.config.ts` |
| `app/routes/todos` | a page that uses the database (reads in `load`; adds, completes and removes with actions) |
| `tests/db.test.ts` | tests that use the database (see "Tests" below) |
| `app/wf.json` | `DATABASE_URL` (defaults below) |

| Database | Default `DATABASE_URL` |
|---|---|
| SQLite | `file:local.db` (`sqlite:local.db` for Rust). For Turso, `libsql://…` and `DATABASE_AUTH_TOKEN` |
| PostgreSQL | `postgres://postgres:postgres@localhost:5432/app` |
| MySQL | `mysql://root:root@localhost:3306/app?allowPublicKeyRetrieval=true` (for Rust, without the part from `?`) |

The PostgreSQL and MySQL defaults match the Docker setup below. In production, pass the connection in the `DATABASE_URL` environment variable.

> [!WARNING]
> `allowPublicKeyRetrieval=true` lets the app log in to MySQL 8 or later without TLS. Use it only for a database on your computer: in production, leave it out and connect over TLS. If an app made with 0.3.0 or earlier stops with an error about `caching_sha2_password`, add it to the default in `app/wf.json` and `drizzle.config.ts` (`prisma.config.ts` for Prisma).

### Commands

| | Drizzle | Prisma |
|---|---|---|
| Apply the migrations | `npm run db:migrate` | `npm run db:deploy` |
| After changing the tables | `npm run db:generate` (writes a migration), then `npm run db:migrate` | `npm run db:migrate` (`prisma migrate dev`: writes and applies it, and regenerates the client) |
| Browse the data | `npm run db:studio` | `npm run db:studio` |
| Before `npm run dev` | the migrations are applied (`predev`) | the same (`predev`) |

In the Rust templates, `db/migrations/*.sql` are embedded in the binary, and the ones not yet applied run at start.

## A local database with Docker

Start PostgreSQL or MySQL before the app. With Docker, these work with the templates' default `DATABASE_URL`:

```sh
# PostgreSQL
docker run -d --name app-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=app -p 5432:5432 postgres:17

# MySQL
docker run -d --name app-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=app -p 3306:3306 mysql:8.4
```

To start the same setup every time, put a `compose.yaml` in the app's folder and run `docker compose up -d` (keep the one you use):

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

- The data stays in the named volumes (`pgdata`, `mysqldata`). To start over, `docker compose down -v`
- MySQL can take a few dozen seconds after starting before it accepts connections. If the first `npm run dev` cannot connect, wait a moment and try again
- These passwords are for local use only; never use them for a production database

## Tests

| Database | `tests/db.test.ts` (`todos` in `src/tests.rs` for Rust) |
|---|---|
| SQLite | a fresh file (an in-memory database for Rust) with the migrations applied, every time. `local.db` is untouched |
| PostgreSQL, MySQL | the database in the `TEST_DATABASE_URL` environment variable: the migrations are applied and `todos` is emptied first. Skipped without it |

Make the test database separate from the one you develop with (its contents are deleted). With the `docker run` setup above (with compose, replace `docker exec app-postgres` with `docker compose exec postgres`, and `docker exec app-mysql` with `docker compose exec mysql`):

```sh
# PostgreSQL
docker exec app-postgres createdb -U postgres app_test
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/app_test npm test

# MySQL
docker exec app-mysql mysql -uroot -proot -e "CREATE DATABASE app_test"
TEST_DATABASE_URL="mysql://root:root@localhost:3306/app_test?allowPublicKeyRetrieval=true" npm test
```

The Rust templates use the same variable (`TEST_DATABASE_URL=… cargo test`). How tests call the app, and how to run the test files in parallel: [Testing](/docs/testing).

## Where things go

- Put the connection in a **`.server.ts`** file such as `app/lib/db.server.ts`. Importing it from browser code stops the build, so connection strings and SQL never reach the browser
- The browser side may import only types from the table definitions (`import type { Todo } from …`). Type imports are erased, so the ORM is never sent to the browser
- Make the connection an environment variable in `app/wf.json`. Without `"public": true`, its value is read when the server starts and never reaches the browser
- Use it from `load`, `actions` and `+server.ts`, not directly from page components (`.wf`)

## Adding a database without the template

In an existing app, add the same files as the template; copying them from an app made with `wingfold create` is the surest way. For PostgreSQL with Drizzle, for example:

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

Kysely, or a driver used directly, work as well.

## Per runtime

| Runtime | What works |
|---|---|
| Bun, Node.js, Deno | the templates' drivers (libSQL, postgres.js, mysql2, Prisma's adapters) as they are |
| Cloudflare Workers | drivers that keep a long TCP connection open do not suit it. For PostgreSQL and MySQL, go through Cloudflare Hyperdrive or use a driver that connects over HTTP (such as Neon's `drizzle-orm/neon-http`). For SQLite, Turso (libSQL) or Cloudflare D1 |
| Rust server | SQLx (`wingfold create --rust --db sqlite\|postgres\|mysql`) |

## With the SPA router or components on a page

The browser cannot connect to a database. From the SPA router's `load` or a component, call an API (Kit's `+server.ts`, or the backend you already have) with `fetch`.
