---
title: Pages from the server
chapter: Apps
---

When pages should come from the server (fast first paint, content for search engines, a database), Kit takes over. Routes become files, and the data comes from `load`, which runs on the server:

```text
app/routes/users/[id]/
├─ +page.ts    load: runs on the server
└─ +page.wf    the page (this component)
```

```ts
// app/routes/users/[id]/+page.ts
export async function load(ctx) {
  const user = await db.user.find(Number(ctx.params.id));   // a database, secrets: all on the server
  return { name: user.name, joined: user.joined };
}
```

The page receives what `load` returned as `data`, and the path's parameters as `params`. The component on the right is such a page, with stand-in values so it can run here. Kit renders it to HTML on the server, the browser takes it over, and links between pages move without reloading, as with the SPA router.

## Try it

Kit runs on a server, so create an app on your computer:

```sh pm
npx @wingfold/cli create my-app
cd my-app && npm install
npm run dev
```

That is the end of the tutorial. Continue with [Kit](/docs/kit), [Adding to Your App](/docs/setup) or the [Playground](/playground).
