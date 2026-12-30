---
description: Test components, pages, APIs and a Rust server with one command, wingfold test.
---

`wingfold test` runs the tests of a project. They are written with `node:test`, which comes with Node.js, and import `.wf` components as they are, with no build step before.

```sh pm
npm install -D jsdom
npx wingfold test
```

An app made with `wingfold create` has it already: `npm test` runs it. It needs Node.js 22.18 or later.

## Testing components

`render` mounts a component in a page (jsdom), to click, type and read what it shows.

```ts
// tests/counter.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { render } from "@wingfold/runtime/testing";
import Counter from "../src/Counter.wf";

test("a click adds one", async () => {
  const c = await render(Counter, { start: 1 });
  await c.click("button");            // type, fire, find, findAll, text, html, tick, destroy
  assert.equal(c.text, "Clicks: 2");
});
```

- Components, `.wf.ts` modules and TypeScript load as they are. Style files are empty, assets (`logo.svg`) are their address, and an import may leave its extension out
- To answer a component's `fetch`, set `globalThis.fetch` in the test. It is put back after the file
- Aliases and plugins of a Vite configuration do not apply. Test a project that needs them with [Vitest](#with-vitest)

## Running tests

```sh
wingfold test                       # every *.test.ts / .mts / .js / .mjs of the project
wingfold test tests/users.test.ts   # files or folders
wingfold test --frontend            # only the tests that render components
wingfold test --backend             # only the others: requests, pages, load, actions, commands
wingfold test --watch               # again after each change
wingfold test --name "sign in"      # tests by name, or --name "/^sign/i"
```

- `--frontend` runs the tests that call `render(…)`, `--backend` all others, also when a file has both
- A test that renders through a helper function counts as backend. Say it for the whole file with `// @wingfold-test frontend` (or `backend`) at its top
- `--workers <n>` is how many run at the same time, and `--reporter <name>` the format of the results (`spec`, `dot`, `tap`, `junit`). The other options are in the [CLI Reference](/docs/cli)
- The exit code is 0 when all passed, 1 when a test failed, and 2 when nothing could run (a build error, no test files, no test with that `--name`)

## What each file starts with

The files run in a few processes, one file after another, instead of a process for each file. A file still starts from nothing:

| Put back | How |
|---|---|
| The project's and the app's modules (a store, a variable, a database connection) | Each file gets its own copies |
| `document`, `window`, `localStorage` | A new page for each file that renders |
| `before`, `beforeEach` and so on at the top of a file | Only for that file's tests |
| `process.env`, the current folder, mocks of `node:test` | As they were before the file |

What you put on `globalThis` yourself and the state inside npm packages stay. Give a file that needs it a process of its own with a comment at its top: `// @wingfold-test isolate`. With `--isolate`, every file has its own.

## Testing a Kit app

`testApp()` calls the app **as the same build as production, inside the test process**. No server and no port, so it is fast and parallel runs never collide.

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();                       // wingfold kit build app --no-hash into .wf (once)
await app.get("/api/hello?name=a");                // a Response
await app.post("/api/todos", { title: "x" });      // objects are sent as JSON
await app.form("/account?/login", { name: "ada", password: "pw" });  // an action; Set-Cookie is kept for the next requests
const page = await app.page("/");                  // { status, html (without hydration markers), title }
const mod = await app.module("app/routes/+page.ts");   // the built module: load, actions, GET, …
await mod.load(app.ctx({ path: "/users/1", params: { id: "1" }, cookies: { name: "a" } }));
await app.run("cleanup", { days: 1 });            // a command of app/commands: the arguments are checked as on the command line
const c = await app.render("app/lib/Counter.wf", { start: 1 });  // rendered inside jsdom
await c.click("button");                           // type, fire, find, findAll, text, html, tick, destroy
```

- How it works: `wingfold kit build` runs with `--no-hash` (to find components by their original paths), and the build's `fetch` entry (`packages/kit/src/fetch.ts`, shared with the Workers adapter) is called directly. The `/_wf/…` imports of browser modules are pointed at the build folder with Node's module hooks (`module.registerHooks`, or `module.register` on older Node)
- A rendered component's `fetch("/api/…")` reaches the `testApp()` that rendered it (sharing its cookies), so several apps or sessions can be used in one test. Send events with `click`, `type` and `fire`: a `fetch` started by an event sent to the element directly goes to the latest `testApp()`. The `.wasm` files of WebAssembly components are read from the build. The DOM is jsdom unless the test set one up (happy-dom and the like)
- With Bun, jsdom 31 needs Bun 1.5 or later: on Bun 1.4 `render()` fails with `undiciInterceptors.decompress is not a function`. Update Bun, or use jsdom 30
- `testApp({ env })` puts environment variables into `process.env` before loading the app. `build: false` uses an existing build. `app`, `out` and `cwd` can be given too
- It is plain JS (`packages/kit/test/index.js`, with types in `index.d.ts`), because Node does not strip types from `.ts` inside `node_modules`

## With a Rust server

With a Rust server, `cargo test` runs after the test files.

- A new app has `tests/counter.test.ts` for a component and `src/tests.rs` for Rust. Run `npm install` once first
- In the test files, `testApp()` starts the server's own program for each file. `app.get`, `app.page` and a component's `fetch("/api/…")` reach the Rust code
- `load`, actions and commands are tested in Rust ([Rust Server](/docs/rust-server))
- `--frontend` runs only the tests that render, `--backend` runs `cargo test` and the other test files. With files given by name, only those run

## Database tests in parallel

When `TEST_DATABASE_URL` is set, the test files run one at a time, as they share that database. To run them in parallel, give each number a database and say how many with `--workers`. The environment variable `WF_TEST_WORKER` is a number from 1 to `--workers` that no other process has at the same time.

```ts
// tests/database.ts: DATABASE_URL of this process, for before() in the tests
import postgres from "postgres";

export async function testDatabase(): Promise<string> {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  url.pathname += `_${process.env.WF_TEST_WORKER ?? 1}`;
  const admin = postgres(process.env.TEST_DATABASE_URL!);
  await admin.unsafe(`CREATE DATABASE "${url.pathname.slice(1)}"`).catch((e) => {
    if (e.code !== "42P04") throw e; // (it is there)
  });
  await admin.end();
  return url.href;
}
```

## In a CI

```sh
wingfold create my-app --ci github   # also writes a GitHub Actions workflow that checks and tests the app
```

- With `--db`, the workflow has that database too
- For another CI, `npm ci` and `npm test` are enough
- `--frontend` and `--backend` together run every test once, so they can be two jobs
- In GitHub Actions, a failed test is shown at its line of the pull request

## With Vitest

`render` works the same in Vitest with [`@wingfold/vite`](/docs/bundlers). Set `environment: "jsdom"`: without it, components are compiled for the server and cannot be mounted.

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

test("a click adds one", async () => {
  const c = await render(Counter, { start: 1 });
  await c.click("button");
  expect(c.text).toBe("Clicks: 2");
});
```

`testApp()` works from `node --test`, Vitest and Bun's test runner too.
