---
title: Attributes and classes
chapter: Basics
---

Attributes take expressions too. Inside a quoted attribute, mix text and `{…}` freely:

```wf
<p style="font-size: {size}px">Hello</p>
```

To turn a class on and off, use `class:name={condition}`. When the variable has the same name as the class, `class:on` is enough.

Styles in `<style>` apply **only inside this component**, so `.on` here cannot leak into the rest of the page.

## Try it

Make the paragraph purple while `on` is true, with `class:on={on}`.
