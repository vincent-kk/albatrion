---
"@canard/schema-form": patch
---

Control expressions now read both absolute paths when a string or an index between them contains brackets or escapes. With `a` set to `"[]"` and `g` set to `1`, `visible: "/a === '[]' && /g === 1"` now shows the field and `derived: "/a === '[]' && /g === 1 ? 5 : 6"` returns `5`. Expressions such as `(/o)[/k] === 1 && (/v).length === 1` now compile.
