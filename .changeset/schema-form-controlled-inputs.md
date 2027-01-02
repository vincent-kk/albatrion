---
"@canard/schema-form": minor
---

Built-in string, number and date-format inputs honor `presentation.controlled: true`, and a composing controlled input keeps its emitted text when a rule on its field rewrites it. The field value updates as edits settle, and the input displays the final field value when composition ends. Inputs whose changes a hybrid parent relays are not covered.
