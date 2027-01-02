---
"@canard/schema-form": patch
---

The Korean README and the packaged agent knowledge files now describe current behavior: context compares URL and other class instances by reference, the `errors` prop is reapplied when its content changes, `find('@')` returns null, array methods inside `batch` settle immediately, and a custom validator's guard pointer is an RFC 6901 pointer without a `#` prefix. The Korean README gains the TypeScript module resolution section.

The `batch` declaration comment no longer says the batch settles as one whole write with item keys carried over by position: it now states that `batch` merges event deliveries and `onChange`, while each array method still settles its arrangement at the call and keeps surviving item nodes, so a batch merges notifications but does not make many array calls cheaper, and one `setValue` of the final array is the cheaper path.

The expressions knowledge file no longer says `(@).a?.b` is required for optional chaining after `@`: `@.a?.b` is the same expression, and a plain `.` through a missing context object throws, which is reported as `EXPRESSION_THREW` to `onError` and leaves the form mounted but degraded until a later input ends without a failure, for example one that supplies the missing object. The troubleshooting file says the same: no reset or load is needed after a throwing expression.

The expressions knowledge file now says that a validator applies every `oneOf`, `anyOf` and `allOf` fragment, also one that `controls.active` has turned off, and that a condition the validator has to follow is written with `const` or `enum` tags or with `if` and `then`. The same holds for a field that its own `controls.active` turns off: a `required` that names it belongs in a `then`. An `if` cannot read `context`, so a condition on `@` is first copied into a field with `derived`. Its `oneOf` example uses `controls.discriminator`: with `controls.active` alone, AJV reported `oneOf` for valid input. The inject file says that a handler also runs when a condition makes it the applied handler of its field, without a change of the value.
