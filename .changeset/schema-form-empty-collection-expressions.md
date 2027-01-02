---
"@canard/schema-form": patch
---

The packaged collection-control examples now guard empty arrays with optional chaining. With omitEmpty enabled an empty array emits undefined; the examples also explain that a form that a throwing expression degraded becomes stable again with the first input after which the expression returns.
