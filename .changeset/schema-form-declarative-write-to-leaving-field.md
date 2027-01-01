---
"@canard/schema-form": patch
---

A value that `controls.inject` or `controls.derived` writes to a field that is inactive before and after the write is dropped as long as the object around the field stays, also when a virtual group carries it or the rule gives the whole object. The field keeps the value it retained, which `inactiveValues` shows, and returns with it. When the rule creates the object or gives the list around the field, the field retains the new value instead, and what it retained before is gone.

If a rule writes a value and closes the field in the same step, the field retains that value. If the rule opens the field in the same step, the field first takes the value it retained, then its default, and the rule's value only when it has neither. To replace a retained value, write to the field after it has opened.

The same order holds when the rule gives the value to the object around the opening field, also a list, `null` or a value of another type: a field that retained a value returns with it, and the place is an object again. When no field returns, the place has what the rule gave, and no default is put into it.

A field that only a branch declares (`oneOf`, `anyOf`, `then`, `else` or a conditional `allOf` entry) takes no value from the write that turns the branch on, and nothing is reported. A handler that returns `{ '/plan': { kind: 'loan', rate: 3 } }` leaves `rate` empty when `kind` turns on the branch that declares it. Declare the field in `properties` with its own `controls.active`, or write it from the handler of `kind`. `setValue` with the same object fills the field.

A handler gets the place of the declaration that holds it as `context.schemaPath`, such as `#/allOf/0/properties/name` where an `allOf` entry adds the handler to a field of `properties`. Compare `context.dataPath` instead where a handler needs to know its field.

A field's own formula runs only while that field is active.
