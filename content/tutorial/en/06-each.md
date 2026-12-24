---
title: Lists
chapter: Logic
---

`{#each}` repeats markup for every item of an array. Give each item a **key** in parentheses, so that when the list changes, existing elements are reused and moved instead of rebuilt:

```wf
{#each fruits as fruit (fruit.id)}
  <li>{fruit.name}</li>
{:else}
  <li>No fruit</li>
{/each}
```

The `{:else}` part shows when the list is empty. Without a key, the compiler warns with [WF301](/docs/errors#wf301).

Arrays in `$state` can be changed in place: `fruits.push(…)` updates the list.

## Try it

- Show every fruit with `{#each}`.
- Add a button that pushes a new fruit.
