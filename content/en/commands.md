---
description: Write work that runs without the server in app/commands, and run it by hand or on a schedule.
---

Cleaning up a database, importing data, a nightly report: work that is neither a page nor an API goes into a **command**. With one more line for the time, the same file runs **on a schedule**. Commands are part of Kit.

## Your first command

Put a file in `app/commands/` and export `run`.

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
wingfold kit run app                              # the list of commands
wingfold kit run app cleanup --days 7 --dry-run   # run one
wingfold kit run app cleanup --help               # its arguments
```

In an app made with `wingfold create`, `npm run cmd -- cleanup --days 7` works too.

| Export | Required | What it is |
|---|---|---|
| `run` | yes | The work itself. Without arguments, `export async function run() { … }` does |
| `description` | | Shown in the list and in `--help` |
| `schedule` | | When it runs by itself (see "Schedules" below) |

What `run` gets:

| Name | What it is |
|---|---|
| `args` | The checked arguments, typed from the schema |
| `signal` | An `AbortSignal`, aborted on Ctrl+C and SIGTERM. The process ends 10 seconds later at the latest |
| `scheduledAt` | The time a scheduled run was due (a `Date`); `undefined` when started by hand |

There is no request, so there is no `ctx`, `hooks.ts` or `+middleware.ts`. Put work shared with your APIs in `app/lib/*.server.ts` and call it from both.

## Names and arguments

- **The path is the name**: `app/commands/db/seed.ts` is `db:seed`. Files and folders use lowercase letters, digits and `-`
- Files and folders that start with `_` are not commands: a place for shared code
- Arguments are written `--days 7` or `--days=7`, `dryRun` as `--dry-run`, and arrays by repeating the argument
- They are checked with `v`, or any Standard Schema of an object. If they do not fit, `run` does not start and the reason is shown

```text
cleanup: --days: Must be at least 1
```

`app/commands` is server-only: nothing of it reaches the browser, and browser code that imports it stops the build.

## In production

In a built app, `run.js` takes the place of `wingfold`.

```sh rt=node
node dist/server/run.js cleanup --days 7
```

```sh rt=bun
bun dist/server/run.js cleanup --days 7
```

```sh rt=deno
deno run -A dist/server/run.js cleanup --days 7
```

| Exit code | Meaning |
|---|---|
| 0 | done |
| 1 | failed (an exception) |
| 2 | wrong arguments, or no such command |
| 130, 143 | stopped by Ctrl+C, SIGTERM |

The process ends when `run` does, even with a database connection still open.

## Schedules

Write the time in `schedule` as a cron expression.

```ts
export const schedule = "0 3 * * *";   // every day at 3:00
```

Times are in UTC. `app/wf.json` changes that:

```json
{ "timezone": "Asia/Tokyo" }
```

- The five fields are minute, hour, day of the month, month and day of the week (0 is Sunday)
- They take numbers, `*`, `,`, `-` and `/`. Names such as `MON`, `@daily`, and a day of the month together with a day of the week are refused, because hosts read them differently
- Write a plain string, not a variable or an expression
- The command has to run without arguments: give the values it needs a `.default(…)`

### Where it runs

| Host | What to do |
|---|---|
| Your own server | start one `cron.js` next to the web server |
| Cloudflare Workers | put the `crons` the build shows into the Wrangler configuration |
| Vercel (experimental) | nothing: the build sets up [Vercel Schedules](https://vercel.com/docs/schedules) (in beta) |
| Netlify (experimental) | nothing: the build makes a scheduled function for each command |

> [!WARNING]
> Schedules on Vercel and Netlify have not been tried on real deployments yet. Check in their dashboards that a run arrives before you rely on it, and please [report](https://github.com/me-you/wingfold/issues) what does not work.

### Your own server

```sh
node dist/server/node.js     # the web server
node dist/server/cron.js     # the schedules (start only one)
```

- **Start exactly one `cron.js`**, however many web servers you run. With two of them, everything runs twice
- Each command runs in a process of its own. While the run before is not finished, the next one is skipped
- What was due while `cron.js` was not running is not made up for
- Calling `run.js` from the system's cron works too

### Cloudflare Workers

The end of the build shows the settings you need. Paste them into the Wrangler configuration.

```toml
# wrangler.toml
[triggers]
crons = ["0 18 * * *"]   # 3:00 in Tokyo, written in UTC
```

- The build warns when they are missing
- To stop all schedules, write `crons = []`. Without the key, the old ones stay
- Workers have no command line, so commands without a `schedule` do not run there. In production, start such work through an API of your own, behind authentication

Bindings such as KV and D1 come from `import { env } from "cloudflare:workers"`. With Wrangler in the project (`npm install -D wrangler`), `wingfold kit run` connects them to the same local data as `wrangler dev`. Careful: a binding marked `"remote": true` reaches **the real data**.

### Vercel and Netlify

- **Vercel**: runs on production deployments only, and may start some minutes late. On the Hobby plan, at most every 15 minutes
- **Netlify**: a run has 30 seconds. Runs on published deploys only

## Make a second run harmless

No host promises exactly one run; now and then the same one arrives twice.

- Work with the same result however often it runs, such as deleting old rows, is fine as it is
- For work that must happen once, such as sending mail, first record the command's name and `scheduledAt` under a unique key, and go on only if that succeeded

Where there is daylight saving time, a command at a set hour still runs once on the day the clocks go back. A time that is skipped when they go forward does not run that day.

## Testing

`app.run()` runs a command inside a test. The arguments are checked as on the command line.

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();
await app.run("cleanup", { days: 1 });
```

More in [Testing](/docs/testing).

## With a Rust server

In Rust, write `app/commands/cleanup.rs`. Names, arguments, exit codes and schedules are the same.

```rust
use wingfold_server::prelude::*;

pub const DESCRIPTION: &str = "Delete old sessions";
pub const SCHEDULE: &str = "0 3 * * *";

#[derive(Deserialize)]
pub struct Args {
    /// Older than this many days
    #[serde(default = "month")]
    days: u32,
    dry_run: bool, // --dry-run; false when left out
}
fn month() -> u32 { 30 }

pub async fn run(cmd: Command, args: Args) -> Result<()> {
    println!("{} days", args.days);
    Ok(())
}
```

```sh
cargo run -- run cleanup --days 7   # while developing (or wingfold kit run app cleanup)
my-app run cleanup --days 7         # in production: it is in the app's binary
my-app cron                         # the schedules (start only one)
```

- `cmd` and `args` can both be left out. `///` comments show in `--help`
- `cmd.stopped().await` and `cmd.is_stopped()` tell of a stop; `cmd.scheduled_at` is the time it was due
- A timezone other than UTC needs the system's timezone database (the `tzdata` package in small container images)
- If your `main` serves the router itself, call `wingfold_server::command(&app).await` before it
