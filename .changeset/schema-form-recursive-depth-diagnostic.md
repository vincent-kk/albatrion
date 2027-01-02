---
"@canard/schema-form": patch
---

A definition that refers to itself, with everything inside it, shows fields down to level 512 of the form; fields outside it have no such limit. Loading or writing data that reaches a deeper declared field, or supplying it through `inject` or a default, fails with `FormErrorCode.BudgetExceeded` and `details.phase: 'structure'`. A write is discarded whole and the form keeps the values it had before. A form that is opened with such data throws. The same limit ends an object that contains itself without a condition, which would otherwise never stop growing. One that contains itself more than once doubles with every level, so it ends with the same error once one input has made more than 500,000 fields and conditions that no data supplied, where it ran out of memory. That also ends a definition that would stop by itself later. What the data itself holds does not count toward this number.

A condition in a recursive definition reads the values at its own level. Data declared only by a closed fragment stays intact even when it extends past level 512. If opening the fragment would show a field beyond that depth, the form rejects the input that opens it.
