---
description: Create your first app with Wingfold Kit, run it, and build it for production.
---

This creates your first web app with [Kit](/docs/kit). You need no knowledge of Rust or WebAssembly (`@wingfold/cli` installs a prebuilt command for your platform, so Rust does not need to be installed either). To add components to a page or an app you already have, start with [Adding to Your App](/docs/setup) instead.

## 1. Create a project

```sh pm
npx @wingfold/cli create my-app
cd my-app
npm install
```

You get a small app with a page, a component, an API, tests and settings (see [Project Structure](/docs/project-structure)).

## 2. Start the development server

```sh pm
npm run dev
```

Open `http://localhost:3000` in your browser.

## 3. Add a page

Create `app/routes/hello/+page.wf` with this content:

```wf
<script lang="ts">
  let count = $state(0)
  let doubled = $derived(count * 2)
</script>

<h1>Hello, Wingfold!</h1>

<button onclick={() => count++}>
  Clicks: {count}
</button>

<p>Doubled: {doubled}</p>
```

Open `http://localhost:3000/hello`. Every save shows up in the browser.

- `$state` creates state that updates the screen when it changes
- `$derived` is a value computed from other state
- `onclick` takes the function to run on a click
- Folders become URLs (`routes/hello/+page.wf` → `/hello`)

## 4. Check and test

```sh pm
npm run check
npm test
```

`check` looks at Wingfold's syntax and TypeScript types; `test` runs the tests in `tests/`.

## 5. Build for production

```sh pm
npm run build
npm start
```

`npm start` runs the server on Node.js, whichever of npm, pnpm, Yarn or Bun installed the dependencies. To run on Bun, use `wingfold kit dev app --runtime bun` in development and `bun dist/server/bun.js` in production. To leave out the runtimes you do not use, list yours in `"runtimes"` of `app/wf.json` (see [Runtimes](/docs/runtimes)).

## Where to go next

- [Components](/docs/components): how `.wf` files are written
- [Kit Overview](/docs/kit): routes, `load` and APIs
- [Layouts & Navigation](/docs/routing): layouts and moving between pages
- [Databases](/docs/database): an app with a database, from `wingfold create my-app --db sqlite` and the like
- [Deploying](/docs/deploying): Cloudflare Workers, Vercel, Netlify and more
