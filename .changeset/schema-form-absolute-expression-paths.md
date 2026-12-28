---
"@canard/schema-form": patch
---

Control expressions now read both absolute paths when a string or an index between them contains brackets or escapes. With `a` set to `"[]"` and `g` set to `1`, `visible: "/a === '[]' && /g === 1"` now shows the field and `derived: "/a === '[]' && /g === 1 ? 5 : 6"` returns `5`. Expressions such as `(/o)[/k] === 1 && (/v).length === 1` now compile.

You can use regular expressions with spaces, such as `/^a b$/.test(/x)` and `(/x).match(/ab [cd]/)`, alongside absolute paths. If a pattern and a path have the same spelling, use `new RegExp('a', 'g')` for the pattern or `#/a/g` for the path.
