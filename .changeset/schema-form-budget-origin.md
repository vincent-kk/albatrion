---
"@canard/schema-form": patch
---

An input whose rules never settle is discarded whole and ends in `FormErrorCode.BudgetExceeded`: the caller's value and every automatic write are dropped, the form keeps the values it had before, and the next write starts from them. In a batch only the failing write is dropped.

How often one rule runs and how many fields one write fills are not limited, so a chain of formulas, conditions or handlers settles however long it is, as long as none of them depends on its own result. After 1,024 waves the form goes on only while it reaches rules, conditions or rows it had not reached since then. A handler that adds the next row in every wave can therefore fail; write such a list in one return.

`diagnostics.exceededBudget` and the error's `details.phase` are `wave` for rules that keep changing each other and `structure` for a form that would show more than 1,000,000 fields. `details.participants` lists the rules and conditions that changed in the last wave.

Form callbacks that keep changing the form also stop. `onChange` and `onStateChange` share one limit of 32 nested calls: past it, neither is called again until the write that began them ends, and that write throws `FormErrorCode.FeedbackLimitExceeded` once. The values and states they wrote stay. An `onChange` that writes many fields once, without leading to further writes, is called for each of them.
