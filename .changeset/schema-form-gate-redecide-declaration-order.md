---
"@canard/schema-form": patch
---

A default or schema selected by a condition no longer depends on the order in which sibling properties are declared. When a condition reads a field that another part of the same load creates or changes after the condition was first decided, for example a nested field whose `controls.active` reads a sibling declared later, including a condition that reads it through a function call such as `String(...)` or a computed property access, the form now decides the condition again, so `defaultValue` loads, the selected defaults and the narrowed `type` of a field match a form that declares the same properties in another order. To check such a condition, the form may evaluate it once more, so a function the condition calls, such as a form context function, may be called more often during one load or write.
