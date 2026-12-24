---
title: Reactive state
chapter: Basics
---

To make the page change, keep the value in `$state`. A `$state` variable is read and written like any other variable, and every place in the markup that uses it updates when it changes.

```wf
<script lang="ts">
  let count = $state(0)
</script>

<button onclick={() => count++}>
  Clicked {count} times
</button>
```

Events are plain attributes: `onclick`, `oninput`, `onkeydown` and so on, given a function.

## Try it

Add a second button that sets `count` back to `0`.
