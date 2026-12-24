---
title: Your first component
chapter: Basics
---

Welcome to Wingfold! Each step has a short explanation here and a live editor on the right. The editor compiles your code **in your browser** as you type, and the preview shows the result.

A component is a `.wf` file. It has a `<script>` for code and plain HTML for markup. Inside markup, curly braces show the value of any JavaScript expression:

```wf
<script lang="ts">
  let name = "world"
</script>

<h1>Hello, {name}!</h1>
```

## Try it

- Change `name` to `"Wingfold"`.
- Add a paragraph that shows `{name.toUpperCase()}` or `{name.length}`.

Open the **JS** tab to see what the compiler made from your component. There is no virtual DOM: the output creates the elements once and updates only what changes.
