---
title: Effects
chapter: Side effects
---

`$effect` runs code after the component appears, and again whenever a value it read changes. The function it returns runs before the next run and when the component goes away: the place to stop timers and remove listeners.

```wf
$effect(() => {
  if (!running) return
  const timer = setInterval(() => seconds++, 1000)
  return () => clearInterval(timer)
})
```

Effects run only in the browser, never during server rendering.

## Try it

- Start a timer that adds 1 to `seconds` every second while `running` is true.
- Add another effect that logs `seconds` to the console (look under the preview).
