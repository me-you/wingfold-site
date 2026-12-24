---
description: While load runs, the browser starts downloading the JS and WASM the page needs.
---

While `load` runs, the browser is told to start downloading the JS and `.wasm` the page uses.

- **HTTP/2** (Node): with the environment variables `TLS_KEY` and `TLS_CERT` (PEM files), the server runs as a `node:http2` TLS server (HTTP/1.1 for clients without HTTP/2). Browsers use Early Hints only over HTTP/2 or later, so this is needed for them to take effect
- **103 Early Hints** (Node): for pages whose `load` is async (returns a Promise), a `103 Early Hints` with `Link`s to the page's modules (runtime, route table, layouts, page, the components they import) and `.wasm` is sent while waiting. Not sent for pages with a sync `load`, data-only requests, or methods other than GET
- **`Link` header**: the same is added to the HTML response. Cloudflare remembers it and sends Early Hints (on Workers). The dedicated Bun and Deno adapters (`Bun.serve`, `Deno.serve`) cannot send 103, so they get only this `Link` header and the `<link>`s below
- **103 and HTTP/2 on Bun and Deno**: run the Node entry `server/node.js` as it is with Bun or Deno (`bun server/node.js`, `deno run --allow-net --allow-read --allow-env server/node.js`). Both can send 103 through `node:http` and `node:http2` (checked with Bun 1.4 and Deno 2.9). Bun's `node:http2` cannot listen on every address (`::`), so with TLS it listens on `0.0.0.0`. Use the dedicated adapters for raw speed, and the Node entry when you need Early Hints
- **Preloading in `<head>`**: `<link rel="modulepreload">` (the same set of modules, with the parts of the runtime that the page's components use: `engine.js`, `heavy.js`). The browser asks for all of them at once instead of finding one inside the other. The `Link` header and the 103 carry the first 24 (some proxies refuse long headers); the HTML has them all. And `<link rel="preload">` for `.wasm`
- Checked in Chrome (HTTP/2, a page whose `load` takes 400 ms): the server saw all the modules and the `.wasm` requested **6–16 ms after** the page request (while `load` was running), and the files were not fetched again after the HTML arrived (thanks to hashed names and `immutable`). Over HTTP/1.1 they were requested only after the HTML arrived (about 320 ms later)
- `<link rel="preload">` for `.wasm` helps over HTTP/1.1 too (with a simulated 40 ms round trip, arrival went from 253 ms to 103 ms)
