// Loaded in <head> before the page paints (see routes/+layout.ts).
// Everything works through attributes on <html> and one click listener on the
// document, so it keeps working across client-side navigation.
(() => {
  const root = document.documentElement;
  const store = {
    get(k) {
      try {
        return localStorage.getItem(`wf:${k}`);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(`wf:${k}`, v);
      } catch {}
    },
  };

  // ----- theme, package manager, runtime -----
  const dark = store.get("theme") ? store.get("theme") === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.pm = store.get("pm") || "npm";
  root.dataset.rt = store.get("rt") || "bun";

  const locale = () => (location.pathname === "/ja" || location.pathname.startsWith("/ja/") ? "ja" : "en");
  const otherLocaleUrl = () => {
    const p = location.pathname;
    const path = locale() === "ja" ? p.slice(3) || "/" : `/ja${p === "/" ? "" : p}`;
    return path + location.hash;
  };

  // ----- clicks -----
  document.addEventListener("click", (e) => {
    const el = e.target instanceof Element ? e.target.closest("[data-set],[data-action]") : null;
    if (!el) {
      if (root.dataset.search === "open" && !e.target.closest(".search-panel")) closeSearch();
      return;
    }
    const set = el.getAttribute("data-set");
    if (set === "pm" || set === "rt") {
      // keep the clicked block in place while every other block switches too
      const top = el.getBoundingClientRect().top;
      root.dataset[set] = el.getAttribute("data-value");
      store.set(set, root.dataset[set]);
      scrollBy(0, el.getBoundingClientRect().top - top);
      return;
    }
    switch (el.getAttribute("data-action")) {
      case "theme": {
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        store.set("theme", next);
        break;
      }
      case "lang":
        location.assign(otherLocaleUrl());
        break;
      case "nav":
        root.dataset.nav = root.dataset.nav === "open" ? "" : "open";
        break;
      case "search":
        openSearch();
        break;
      case "copy": {
        const block = el.closest(".code-block");
        const pre =
          [...block.querySelectorAll("pre")].find((p) => p.offsetParent !== null) ?? block.querySelector("pre");
        // innerText (not textContent): each line is a block, and innerText keeps the line breaks
        // biome-ignore lint/performance/useDomNodeTextContent: line breaks are needed
        const text = pre.innerText.replace(/\n$/, "");
        navigator.clipboard?.writeText(text).then(() => {
          const label = el.querySelector("[data-copy-label]");
          const before = label.textContent;
          label.textContent = locale() === "ja" ? "コピーしました" : "Copied";
          setTimeout(() => {
            label.textContent = before;
          }, 1600);
        });
        break;
      }
    }
  });

  // close the mobile menu after following a link
  document.addEventListener("click", (e) => {
    if (e.target instanceof Element && e.target.closest(".docs-sidebar a, .site-menu a")) root.dataset.nav = "";
  });

  // ----- search -----
  const index = {};
  let results = [];
  let active = 0;

  async function load() {
    const l = locale();
    if (!index[l]) index[l] = fetch(`/search/${l}.json`).then((r) => r.json());
    return index[l];
  }

  const els = () => ({
    input: document.querySelector("[data-search-input]"),
    list: document.querySelector("[data-search-results]"),
  });

  function openSearch() {
    root.dataset.search = "open";
    const { input } = els();
    input.value = "";
    render("");
    requestAnimationFrame(() => input.focus());
  }

  function closeSearch() {
    root.dataset.search = "";
  }

  async function render(q) {
    const pages = await load();
    const query = q.trim().toLowerCase();
    results = [];
    for (const p of pages) {
      if (!query || p.t.toLowerCase().includes(query) || p.g.toLowerCase().includes(query)) {
        results.push({ title: p.t, sub: p.g, url: p.u });
      }
      if (query) {
        for (const [text, id] of p.h) {
          if (text.toLowerCase().includes(query))
            results.push({ title: text, sub: `${p.g} › ${p.t}`, url: `${p.u}#${id}` });
        }
      }
    }
    results = results.slice(0, 40);
    active = 0;
    const { list } = els();
    list.replaceChildren();
    if (!results.length) {
      const empty = document.createElement("p");
      empty.className = "search-empty";
      empty.textContent = list.getAttribute("data-empty");
      list.append(empty);
      return;
    }
    results.forEach((r, i) => {
      const a = document.createElement("a");
      a.className = "search-item";
      a.href = r.url;
      if (i === 0) a.setAttribute("data-active", "");
      const small = document.createElement("small");
      small.textContent = r.sub;
      const span = document.createElement("span");
      span.textContent = r.title;
      a.append(small, span);
      a.addEventListener("click", closeSearch);
      a.addEventListener("mousemove", () => select(i));
      list.append(a);
    });
  }

  function select(i) {
    const items = els().list.querySelectorAll(".search-item");
    if (!items.length) return;
    active = (i + items.length) % items.length;
    for (const [n, el] of items.entries()) el.toggleAttribute("data-active", n === active);
    items[active].scrollIntoView({ block: "nearest" });
  }

  document.addEventListener("input", (e) => {
    if (e.target instanceof Element && e.target.matches("[data-search-input]")) render(e.target.value);
  });

  document.addEventListener("keydown", (e) => {
    const typing = e.target instanceof Element && e.target.matches("input, textarea, [contenteditable]");
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
      e.preventDefault();
      root.dataset.search === "open" ? closeSearch() : openSearch();
      return;
    }
    if (root.dataset.search !== "open") return;
    if (e.key === "Escape") closeSearch();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      select(active + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      select(active - 1);
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      els().list.querySelectorAll(".search-item")[active]?.click();
    }
  });

  // ----- "On this page": highlight the section being read -----
  let observer;
  function watchHeadings() {
    observer?.disconnect();
    const links = document.querySelectorAll("[data-toc] a[data-id]");
    if (!links.length) return;
    const byId = new Map([...links].map((a) => [a.getAttribute("data-id"), a]));
    const visible = new Set();
    observer = new IntersectionObserver(
      (entries) => {
        for (const en of entries) en.isIntersecting ? visible.add(en.target.id) : visible.delete(en.target.id);
        const first = [...byId.keys()].find((id) => visible.has(id));
        if (!first) return;
        for (const [id, a] of byId) a.toggleAttribute("data-current", id === first);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    for (const id of byId.keys()) {
      const h = document.getElementById(id);
      if (h) observer.observe(h);
    }
  }

  // run on the first page and again whenever the router swaps the content
  addEventListener("DOMContentLoaded", () => {
    watchHeadings();
    new MutationObserver(() => {
      clearTimeout(watchHeadings.t);
      watchHeadings.t = setTimeout(watchHeadings, 50);
    }).observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
  });
})();
