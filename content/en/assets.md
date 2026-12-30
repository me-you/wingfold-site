---
description: Hashed file names, static files, compression, per-page CSS and image optimization, all done by wingfold kit build.
---

## Hashed file names and long-term caching

Every client file gets a name with a hash of its content (`+page.js` → `+page.3f9c0a1b2d.js`, `page.wasm` → `page.ce8eec6035.wasm`).

- The same content gets the same name and changed content a new one, so browsers and CDNs can cache them **for a year, `immutable`**. The Node, Bun and Deno adapters send `Cache-Control: public, max-age=31536000, immutable` for hashed files under `/_wf/`, and Workers get a `client/_headers` with the same
- A file's hash is computed **after the new names of the files it refers to are written into it**. When a component or the runtime below changes, the names of the files that load it change in turn (an old name never serves new content)
- References are strings that point to other client files (`"/_wf/…"`, `"./…"`, `"../…"`): imports, `new URL("./x.wasm", import.meta.url)`, the module list of the route table, and the module list, preloads and start script in the server's `app.js`. Modules that import each other (cycles) are named from their own content only
- The same source gives the same names (checked by building twice). The map from original to new names is in `dist/manifest.json`
- The hash is FNV-1a (40 of 64 bits), for telling cache entries apart, not for detecting tampering

## Static files (`app/static`)

Files in `app/static/` are served at the same path (`app/static/favicon.svg` → `/favicon.svg`).

- They are copied to `dist/client/`. On Node, Bun and Deno, a path no route matches is first looked up as a file (`/x` → `x`, `x.html`, `x/index.html`), then the 404 page
- Names starting with `.`, `_wf`, `_headers`, `_redirects`, and paths that leave the folder are never served

## Compression (minifying, brotli and gzip)

`wingfold kit build` makes client files small (`--no-minify` and `--no-compress` turn this off).

- **Minifying**: every client `.js` is minified with oxc (whitespace, shorter names, constant folding; export names and property names stay). It runs before hashing, so names come from the minified content
- **Only the parts of the runtime the app uses**: the shared `runtime/index.js` has the functions some module of the app imports. The first component with a feature no other had (a `<select>` with `bind:value`, say) changes that file, so browsers fetch it again after the deploy. With `--no-hash` or `--no-minify` it is whole
- **Precompressed brotli and gzip**: next to `.js`, `.wasm`, `.html`, `.json`, `.css`, `.svg` and similar files in `dist/client`, `.br` (brotli, maximum compression) and `.gz` (gzip, maximum compression) are written. Files too small to gain are skipped
- Node, Bun and Deno return the precompressed file with `Content-Encoding` when `Accept-Encoding` has `br` (or else `gzip`), with `Vary: Accept-Encoding`. Nothing is compressed per request, so no CPU is spent
- On Workers, Cloudflare compresses by itself, so `.br` and `.gz` are kept out of the upload with `.assetsignore`
- In the sample app, the JS needed to open the home page (runtime with the router, route table, layout, page and components: 5 files) is **61.1 KB → 31.5 KB minified → 10.0 KB with brotli** (11.1 KB with gzip). All client JS: 72.7 KB, 27.5 KB with brotli
- Build time: the whole sample app (3 prerendered pages, compression included) takes 0.29 s (release build); 0.12 s without compression

## CSS (split per page, unused rules removed, class names shortened)

`wingfold kit build` optimizes the app's CSS as a whole: `app/app.css` (CSS you wrote, Tailwind's output, Bootstrap and the like) and each component's `<style>` (scoped). The work is done in Rust by `wingfold_css` (using [Lightning CSS](https://lightningcss.dev/)).

- **Three tiers**:
  - rules the page uses are inlined in `<head>` as `<style data-wf-css>` (if within 14 KB after brotli; they arrive in the first round trip, so rendering does not wait for CSS)
  - rules used by two or more pages go to a shared file `/_wf/css/app.<hash>.css`
  - rules for one page only go to a per-page file `/_wf/css/p<n>.<hash>.css`
  - the page file loads after the shared one, so a one-page rule that a later rule of the same page could override (`text-brand-700`, then `dark:text-white` setting the same property) stays in the shared file, in its original place. This keeps the order of overrides within a page (where order across pages can change, see the note below)
  - pages with inlined CSS prefetch these two files with `<link rel="prefetch">`. Pages too large to inline load them with `<link rel="stylesheet">`
- **Navigation**: the router adds the CSS files of the next page and switches the view once they have loaded (no flash of unstyled content). On the first navigation the inlined `<style>` is removed (the same rules are in the files, and keeping it would change their order)
- **Removing unused rules**: selectors that need a class no page of the app can produce are removed, selector by selector. Treated as producible:
  - strings in `class="…"`, `class="a {b}"`, `class:x` and `class={…}` in the markup
  - words in strings in scripts and expressions (`const c = ok ? "btn-success" : "btn-primary"` keeps both)
  - a page's components are followed through layouts, error pages and imported `.wf` files
- **Minifying**: Lightning CSS's structural optimizations (merging rules, shorter forms, removing needless prefixes). `/*! … */` license comments are kept once, in the shared file
- **Target browsers**: by default about the last five years (Chrome 90, Firefox 88, Safari 14). For Tailwind v4 CSS, Chrome 111, Firefox 128 and Safari 16.4, which Tailwind v4 itself needs (rewriting for older browsers would only make it larger)
- **Precompression**: CSS files get `.br` and `.gz` too, and hashed names for long-term caching

Settings in `app/wf.json` (optional):

```json
{
  "css": {
    "mode": "safe",
    "safelist": ["show", "bg-*"],
    "keep": ["js-hook"],
    "presets": ["bootstrap"],
    "inline": 14336,
    "targets": { "chrome": 111, "firefox": 128, "safari": "16.4" }
  }
}
```

- `mode`: `"safe"` (the default; class names stay) or `"aggressive"`
  - aggressive shortens class names (`a`, `b`, … starting with the most used). CSS and markup (both server and client output) are rewritten the same way, so hydration holds
  - components' scoping classes (`wf-1a2b3c`) are shortened too
  - names that appear in code strings (`classList.add("open")` and the like) and names in `keep` and `safelist` stay
- `safelist`: classes added at run time. A trailing `*` matches a prefix (put classes built like `bg-${color}` here). Never removed on any page
- `keep`: classes whose names stay (removed if unused)
- `presets`: `"bootstrap"` adds the classes Bootstrap's JS toggles (`show`, `fade`, `collapsing`, `modal-open`, …) to the safelist
- `inline`: the inlining limit (bytes after brotli)
- CSS-in-JS is not covered

With Tailwind: output to `app/app.css` with the Tailwind CLI or the like, then run `wingfold kit build` (let Tailwind read `.wf` files with `@source "./routes/**/*.wf";` or similar).

Sizes (the CSS a page uses; brotli at maximum compression):

| | Original | Wingfold (safe) | Wingfold (aggressive) |
|---|---|---|---|
| Bootstrap 5.3 (a small 3-page app) | bootstrap.min.css 232 KB (22.8 KB brotli) | 28.1 KB (**5.4 KB**, inlined) | 27.9 KB (5.3 KB) |
| Tailwind v4.3 (the same app) | `--minify` 6.0 KB (1.75 KB brotli) | 5.5 KB (1.63 KB, inlined) | 5.4 KB (1.60 KB) |

Tailwind outputs only the classes used, so the savings are small. Even so, the first page renders without a CSS request.

Note: splitting rules into files can change the order of rules with equal specificity (per-page files come after the shared file). If overrides rely on order, move them to the shared side with `safelist`, or distinguish them by specificity.

## Image optimization

For `<img src="/photo.jpg">` in a `.wf` whose `src` points to a JPEG, PNG or WebP in `app/static`, `wingfold kit build` does the following (the element stays an `<img>`; the CSS and the DOM keep their shape).

```html
<img src="/_wf/img/photo-960.<hash>.webp"
     srcset="/_wf/img/photo-640.<hash>.webp 640w, … /_wf/img/photo-1920.<hash>.webp 1920w"
     sizes="100vw" width="2400" height="1600" loading="lazy" decoding="async" alt="…">
```

- Widths: those of 640, 960, 1280 and 1920 px smaller than the original, plus the original width (up to 1920). An image with `width="320"` gets 320 and 640 (for 2× screens), with `sizes="320px"`
- Without `width` and `height`, the original size is filled in (no layout shift while loading). In CSS, use `max-width: 100%; height: auto`
- `loading="lazy" decoding="async"` are added (images with `loading` or `fetchpriority` are not made lazy; give the large image visible first `fetchpriority="high"`)
- AVIF: AVIF files of the same widths are made too. Node, Bun and Deno return AVIF at the WebP URL when the browser accepts it (`Accept: image/avif`, with `Vary: Accept`). Workers get WebP only
- File names come from the content, so they are cached long-term (`immutable`)
- Converted images are kept in `.wf-cache/img` next to `app/` and reused by the next build (add `.wf-cache/` to `.gitignore`). Converting a 1,600 px photo into 5 widths takes a few seconds. `wingfold kit dev` does not convert
- Installing with Cargo on an Intel or AMD CPU: `cargo install wingfold_cli` needs no extra tools, and writes AVIF files 1.1 to 1.6 times slower than the npm package's binary (the files are the same). With [nasm](https://nasm.us) installed, `cargo install wingfold_cli --features avif-asm` is as fast. For a Rust server, set the same feature in `Cargo.toml`: `wingfold_build = { version = "0.1", features = ["avif-asm"] }`. ARM (such as Apple silicon) is fast without it. Only the build takes longer, not the pages
- Not covered: `src` given as an expression (`src={url}`), external URLs, images with your own `srcset`, SVG and GIF

Settings in `app/wf.json`:

```json
{ "images": { "widths": [640, 960, 1280, 1920], "quality": 78, "avif": true } }
```

`"images": false` turns it off. The sample photo (a 1,600×1,000 JPEG of 97 KB) becomes 22 KB as a 1,600 px WebP, 11 KB as AVIF, and 8 KB as a 640 px WebP for phones.
