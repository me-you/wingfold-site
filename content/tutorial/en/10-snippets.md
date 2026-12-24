---
title: Snippets
chapter: Composition
---

A **snippet** is a reusable piece of markup inside the component. Declare it with `{#snippet}` and place it with `{@render}`:

```wf
{#snippet card(name, role)}
  <div class="card">
    <strong>{name}</strong>
    <span>{role}</span>
  </div>
{/snippet}

{@render card("Ada", "Engineer")}
```

Snippets are also how components take children: a component receives `children: Snippet` and renders it with `{@render children()}`.

## Try it

Turn the card markup into a `card` snippet, render it for each person, and add one more card for yourself.
