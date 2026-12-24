---
title: Pages in the browser
chapter: Apps
---

With the SPA router, one app shows several pages and moves between them without reloading. Routes are written in code: a path and the component to show.

```ts
createRouter({
  mode: "hash",
  routes: [
    { path: "/", component: Home },
    { path: "/about", component: About },
  ],
}).mount(view)
```

Links are plain `<a href>`. Here the router runs in `hash` mode (`#/about`), which works anywhere, even inside this preview; a real app usually uses real paths.

Try clicking **About**, pressing its button, then going back and forth: each page is a component of its own.

## Try it

`User.wf` is ready next to `App.wf`. Add a route `/users/:id` for it and links to `#/users/1` and `#/users/2`. The `:id` part reaches the component as `params.id`.

More in [SPA Router](/docs/spa-router).
