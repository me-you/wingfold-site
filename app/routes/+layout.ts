import type { PageCache } from "@wingfold/kit";

// Every page: prerendered (in both languages), with the shared <head> parts.
export const prerender = true;

// What is still rendered on request (a path with a query, a slug no page has) is kept
// in memory for an hour and refreshed in the background for a day.
export const cache: PageCache = { maxAge: 3600, staleWhileRevalidate: 86400 };

export function title() {
  return "Wingfold — Start small. Grow freely.";
}

export function meta() {
  return {
    description:
      "Wingfold is an adaptive, compiler-first web framework. No virtual DOM; JavaScript or WebAssembly, chosen per component.",
    "theme-color": "#0a0a0f",
    "og:site_name": "Wingfold",
    "og:type": "website",
    "twitter:card": "summary_large_image",
  };
}

export function links() {
  return [{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" }];
}

// Blocking on purpose (tiny): sets the theme, the chosen tabs and the language
// switch before the page paints, and handles copy, search and the mobile menu.
export function scripts() {
  return [{ src: "/init.js" }];
}
