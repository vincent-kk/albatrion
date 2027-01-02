---
"@canard/schema-form": patch
---

The arrays guide explains which data saving and loading `getValue()` can lose. Items trimmed by `omitTrailingEmpty` are absent from the saved input. A field whose empty string was omitted can take its default on reload, as can a saved empty array position. Use the original input separately if you need values omitted by the form's output rules.
