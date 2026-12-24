---
title: Form inputs
chapter: Logic
---

`bind:value` connects an input to a `$state` both ways: typing changes the variable, and changing the variable changes the input.

```wf
<input bind:value={name} />
```

For checkboxes, use `bind:checked`. Only `bind:value`, `bind:checked` and `bind:this` exist, and the variable must be a `$state` ([WF102](/docs/errors#wf102)).

## Try it

- Bind the input to `name`.
- Add a checkbox bound to a new `agree` state, and show a thank-you message when it is checked.
