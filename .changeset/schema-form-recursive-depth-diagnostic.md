---
"@canard/schema-form": patch
---

A schema that refers to itself shows fields down to 512 levels. Loading or writing data that reaches a deeper declared field, or supplying it through `inject` or a default, fails with `FormErrorCode.BudgetExceeded` and `details.phase: 'structure'`. A write is discarded whole and the form keeps the values it had before. A form that is opened with such data throws. The same limit ends an object that contains itself without a condition, which would otherwise never stop growing.

A condition in a recursive definition reads the values at its own level. Data declared only by a closed fragment stays intact even when it extends past level 512. If opening the fragment would show a field beyond that depth, the form rejects the input that opens it.
