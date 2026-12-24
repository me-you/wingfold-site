---
title: Waiting for data
chapter: Side effects
---

`{#await}` shows one thing while a Promise is pending, and another when it settles:

```wf
{#await result}
  <p>Loading…</p>
{:then text}
  <p>{text}</p>
{:catch e}
  <p>{e.message}</p>
{/await}
```

When `result` changes to a new Promise, the result of the old one is ignored, even if it settles late.

Open the **Problems** tab: notes [WF202](/docs/errors#wf202) and [WF204](/docs/errors#wf204) say that `wait` runs in JS because it uses `Promise` and `setTimeout`. Notes are not errors; they explain where your code runs.

## Try it

Show the loading state, the text and the error with `{#await}`.
