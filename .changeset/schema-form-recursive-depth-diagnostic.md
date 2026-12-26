---
"@canard/schema-form": patch
---

A schema that refers to itself shows fields down to 512 levels. Loading or writing data that goes deeper, or supplying it through `inject` or a default, fails with `FormErrorCode.BudgetExceeded` and `details.phase: 'structure'`. A write is discarded whole and the form keeps the values it had before; a form that is opened with such data throws. The same limit ends an object that contains itself without a condition, which would otherwise never stop growing.
