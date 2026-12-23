---
"@canard/schema-form": patch
---

A declaration that fires or demands recursive places more than 512 times from one first firing, or more than 64 times along one chain, now ends the settlement in a budget error, including finite forms that previously committed. The write that exceeds a budget is discarded whole: the caller's value and every automatic write are dropped, the form keeps the values it had before, and the next write starts from them. In a batch only the failing write is dropped. The error lists every participant in an exceeded chain or first-firing group. Fields that appear through a calculation or condition, including fields left out of written items, count toward the allowances of matching rules whose writes changed the form in the same round, so compute the list's length from caller data with `derived`, let the caller write the length, or include the field in the items the rule writes to avoid sharing the allowance of a rule that fired alongside the write.
