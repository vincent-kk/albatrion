---
"@canard/schema-form": patch
---

A default or schema selected by a condition no longer depends on the order in which sibling properties are declared. When a condition reads a field that another part of the same load creates or changes after the condition was first decided, for example a nested field whose `controls.active` reads a sibling declared later, the form now decides the condition again, so `defaultValue` loads, the selected defaults and the narrowed `type` of a field match a form that declares the same properties in another order.
