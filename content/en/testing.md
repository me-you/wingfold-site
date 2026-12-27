---
description: Call the app as the production build inside the test process, with no server and no port.
---

Calls the app **as the same build as production, inside the test process**. No server and no port, so it is fast and parallel runs never collide. Works from `node --test`, Vitest and Bun's test runner (the `wingfold create` template comes with `npm test` = `node --test` and `tests/app.test.ts`).

```ts
import { testApp } from "@wingfold/kit/test";

const app = await testApp();                       // wingfold kit build app --no-hash into .wf (once per process: test files can run in parallel)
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
- `testApp({ env })` puts environment variables into `process.env` before loading the app. `build: false` uses an existing build. `app`, `out` and `cwd` can be given too
- It is plain JS (`packages/kit/test/index.js`, with types in `index.d.ts`), because Node does not strip types from `.ts` inside `node_modules`

## Testing components on their own

Components built with `wingfold build` can be mounted on jsdom and checked with a test runner such as Vitest.

```js
// vitest.config.js
export default { test: { environment: "jsdom" } };
```

```js
// tests/counter.test.js
import { expect, test } from "vitest";
import { flush, mount } from "@wingfold/runtime";
import Counter from "../dist-wf/Counter.js";

test("counts clicks", () => {
  const el = document.createElement("div");
  document.body.append(el);
  const app = mount(Counter, el, { label: "Likes" });
  el.querySelector("button").click();
  flush();                                  // apply the update now
  expect(el.querySelector("button").textContent).toBe("Likes: 1");
  app.destroy();
});
```

- Run `wingfold build src --out dist-wf` before the tests (a `pretest` script does it)
- Updates are applied together in a microtask, so call `flush()` before checking
- To change props from outside in a test, use `mount_props` and signals ([Using from JavaScript](/docs/using-from-js))
