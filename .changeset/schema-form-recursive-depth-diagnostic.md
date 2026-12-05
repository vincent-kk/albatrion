---
"@canard/schema-form": patch
---

When loading or writing a recursive value, or supplying it through `injectTo` or a default, the form keeps data through depth 512 and reports `RECURSIVE_SHAPE_DIVERGED` at that operation if the value goes deeper. Reports for injections and defaults identify the field and schema declaration that supplied the value. The operation ends at that report: rules and defaults it had not yet applied are skipped and are not carried over to a later operation. Activating a hidden part of the retained value later creates fields up to that depth without a second report. Recursive fields opened by a formula are subject to the declaration's materialization budget.
