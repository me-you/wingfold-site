---
description: Add external scripts and JSON-LD structured data to <head> from +page.ts or +layout.ts.
---

`scripts()` and `jsonld()` exported from `+page.ts` or `+layout.ts` go into `<head>`.

```ts
// structured data for search engines → <script type="application/ld+json">
export function jsonld({ data }) {
  return { "@context": "https://schema.org", "@type": "Person", identifier: data.id, name: data.name };
}

// external scripts → <script src="…" async>
export function scripts() {
  return [{ src: "https://cdn.example.com/profile-card.js", async: true }];
}
```

- Order: layouts (outermost first), then the page. `jsonld()` may return one object or an array; all are listed
- In `scripts()`, an attribute set to `true` is written as its name only (`async`), `false` is left out. The same `src` appears once (even if both a layout and the page have it)
- `</script>` and the like inside JSON-LD are escaped, as page data is
- **Navigation**: the router replaces the JSON-LD with the new page's and **adds only external scripts not loaded yet** (a script that ran cannot be undone by removing its tag, so tags are not removed)
