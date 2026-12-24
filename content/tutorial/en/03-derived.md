---
title: Derived values
chapter: Basics
---

A value computed from other state is a `$derived`. It updates by itself when what it reads changes, and it is computed only when needed.

```wf
<script lang="ts">
  let count = $state(1)
  let double = $derived(count * 2)
</script>
```

The compiler works out at build time which values depend on which, so for most components no dependency tracking has to happen while the page runs.

## Try it

Add `square`, the square of `count`, and show it under the doubled value.
