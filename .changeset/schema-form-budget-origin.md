---
"@canard/schema-form": patch
---

A declaration that fires or demands recursive places more than 512 times from one first firing, or more than 64 times along one chain, now ends the settlement in a budget error, including finite forms that previously committed. The error lists every participant in an exceeded chain or first-firing group. Rules on directly written items use the allowances carried by the rule that writes them, and rules on fields that appear through a calculation or condition, including fields left out of a directly written item, share the firing allowances of matching rules that fired alongside the write, so compute a list's length with `derived` or have the caller write it to avoid a budget error naming 512 or more new calculated rows appearing together.
