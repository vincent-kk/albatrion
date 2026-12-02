---
"@canard/schema-form": patch
---

IME composition continues when an input's own `injectTo` rewrites its value. Built-in text, number and date inputs declared with `presentation.controlled: true` keep the native draft during composition and display the field's reading when composition ends.
