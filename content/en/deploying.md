---
description: How to deploy to Vercel, Netlify, Leapcell and other hosts.
---

| Target | What to do | How it works |
|---|---|---|
| Vercel | keep the build command `npm run build` (detected from `VERCEL=1` in Vercel's builds). Locally: `wingfold kit build app --out dist --adapter vercel` | writes `.vercel/output` (Build Output API v3). `static/` is `dist/client` (without `.br`, `.gz` and `_headers`; Vercel compresses), and `functions/index.func` is `dist/server` with a `node:http` `(req, res)` handler (Node.js 22, with response streaming). A function folder holds only its own contents, so the npm packages the server code imports (and their dependencies) are copied from `node_modules`. `config.json` applies `_headers` as headers, routes prerendered pages to their files, then static files, and the rest to the function |
| Netlify | detected the same way (`NETLIFY=true`). Build once locally with `--adapter netlify` and commit the `netlify.toml` it writes | `.netlify/v1/functions/wf-server.mjs` (Frameworks API): a function that calls the fetch entry of `dist/server` (the same `fetch.ts` as Workers). `path: "/*"` and `preferStatic: true` put static files first. The published folder is `dist/client` (`_headers` works as it is). Netlify bundles the dependencies |
| Leapcell, Render, Railway, Fly.io and other hosts that run a Node server | build command `npm install && npm run build`, start command `npm start` (`node dist/server/node.js`). The server listens on `PORT` (Leapcell recommends 8080, so set both the port field and `PORT` to 8080) | no extra files needed |
| Cloudflare Workers, Deno Deploy | `dist/server/workers.js`, `dist/server/deno.js` | see the table above |

- `--adapter` is `vercel` or `netlify`. Without it, the build's environment variables (`VERCEL=1`, `NETLIFY=true`) decide
- Work that runs on a schedule is set up differently on each host: [Commands & Schedules](/docs/commands)
- The Node.js version on Vercel can be changed with `WF_VERCEL_RUNTIME` (e.g. `nodejs24.x`)

## Cloudflare Workers

`dist/server/workers.js` is the Worker, and `dist/client` its static files (Workers Static Assets). Prerendered pages are served as files without running the Worker.

```toml
# wrangler.toml
name = "my-app"
main = "dist/server/workers.js"
compatibility_date = "2026-12-01"

[assets]
directory = "dist/client"
```

```sh pm
npm run build
npx wrangler@4 login          # once (if it fails: npx wrangler@4 login --device)
npx wrangler@4 deploy         # → https://my-app.<subdomain>.workers.dev
```

- Environment variables go in `[vars]` of `wrangler.toml`, secrets through `npx wrangler@4 secret put NAME`. Variables in `wf.json` that are not `public` are read from the Worker's vars and secrets when it starts
- Database drivers that keep a TCP connection open do not suit Workers: see [Databases](/docs/database)

## Docker (anywhere that runs a server)

```dockerfile
FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build

FROM oven/bun:1
WORKDIR /app
COPY --from=build /app/package.json /app/bun.lock ./
RUN bun install --frozen-lockfile --production   # npm packages the server code imports
COPY --from=build /app/dist ./dist
ENV PORT=3000
EXPOSE 3000
CMD ["bun", "dist/server/bun.js"]
```

For Node.js: `node:22-slim`, `npm ci` and `npm ci --omit=dev`, started with `node dist/server/node.js`.

## Showing it to a few people

To show a site to a few people before it is public, the host's own protection is the simplest:

| Host | How |
|---|---|
| Cloudflare Workers | in the Worker's Domains & Routes settings, enable Cloudflare Access on workers.dev and allow only their e-mail addresses |
| Vercel | Deployment Protection (a password, or Vercel login) |
| Netlify | password protection (site protection) |

Search engines stop at the sign-in page too. Turn it off when the site goes public.
