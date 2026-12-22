---
"@canard/schema-form": patch
---

An `inject` write can update a declared field that stays inactive, including a nested property or a member of a virtual group. Inspect the retained value through `inactiveValues` and read it when the field re-enters. If a field appears only temporarily during an update and finishes inactive, a transient automatic write does not replace its caller-supplied or previously retained value.

An injection applied after a gate closes can replace the retained value at the field it names, including after a gate-closing member of `node.batch()`. It can replace an already inactive field's caller-supplied retained value in the same batch or a later update. An injection can name the field directly, through a whole parent object or array, or through a virtual group. Omitting an already inactive child from a parent injection keeps its retained value. This also means an injection can supply a retained value for a newly grown array position that never becomes active.

A live parent's `controls.derived` can also update a descendant's retained value when its result supplies that descendant, including after the descendant's gate closes in a batch. A field's own formula runs only while that field is active.

If a rule writes a value and closes its gate in the same step, the write reaches the live field and the form retains the named value, including one supplied through a whole parent or virtual group. Among concurrent rules that name the same field, the higher-ranked rule supplies the overlapping value. A later rule can replace it. When an earlier rule omits a live field and a later rule names it before exit, the form retains the later value.

If a rule reopens the field within one write, a value named for the field becomes live. A direct write to the revived field leaves unnamed siblings alone. When a parent reopens and a later whole write names one of its inactive fields, that field retains the later value.

A pending declarative write to a leaving field is discarded when its array item is removed, even if a new item occupies the same index during the update.
