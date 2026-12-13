# Virtual group behavior on the product and reference engines

The product supports a grouped editor, member defaults and formulas, and scoped reset. The group’s own `injectTo` misses every tuple change in both engines. A second difference matters when testing expressions: the reference reevaluates an external condition more often, even though it reads the same absent value.

| Row | Feature | Verdict |
|---|---|---|
| 1 | Node, input, tuple write, clear, malformed write | works as documented (clear and malformed writes: works, undocumented in the consumer guide) |
| 2 | Member defaults and precedence | works as documented |
| 3 | Member formulas, precedence and failure | works as documented |
| 4 | Group’s own handler | contradicts the record |
| 5 | Watch on the group and watch of its address | differs between the engines for the former |
| 6 | Group activation and presentation flags | differs between the engines for the presentation flags |
| 7 | Another field reading the group | differs between the engines in condition evaluation count |
| 8 | Exit policy, required and validation errors | differs between the engines (reference coverage); product validation works as documented |
| 9 | Inactive or absent member, reset, array item | works as documented (array-item scope: works, undocumented) |

The common object has three string properties, `startDate`, `endDate`, and `label`. Its `options.virtual.period.fields` is `['startDate','endDate']`. Below, ∅ means JavaScript `undefined`. Unless stated otherwise, a load supplies only `startDate:'A'`. “Doc” refers to the package’s `docs/agents/skills/schema-form-skill/knowledge/virtual-schema.md`; “record” refers to the “Virtual group” decision. MODEL references are to `src/core/engine/assets/MODEL.md` in the verify checkout. The record has no group-specific ruling on flags, exit policy, validation, or array placement.

**1. Read, edit, clear, refuse.** Doc: “tuple ordered by `fields`” and “scatters the tuple back into the individual fields.” MODEL line 176 specifies arity and clear; the record assigns the tuple to the node.
Both: load → [A,∅]; set endDate=B → [A,B]; set period=[X,Y] → both stored fields change. A subsequent one-element write throws `INVALID_VIRTUAL_NODE_VALUES` without changing either field. Clearing period → [∅,∅] and root {}.
Product: a mounted React FieldInput displayed all four tuples, and its button’s onChange produced X/Y. The reference exposes the node reading and write operation only; it has no renderer.

**2. Defaults.** Doc: “An `undefined` element still wins, so that member gets no default.” MODEL line 186 and the record rank group elements above member defaults; supplied data wins.
Both: with own defaults ownS/ownE, group [G,H] and empty load → [G,H]; loading A → [A,H]. Group [∅,H] and empty load → [∅,H], with no startDate output key.
Both reject [short] at construction. Product reports `INVALID_CONTROL_SHAPE`; reference reports `Outside the reference: options.virtual.period.controls.default`.

**3. Derived.** Doc: “a result of another shape fails like a throwing `derived`, and the members keep their values.” MODEL line 186 and the record give the group precedence and one failure per group.
Both: startDate’s own formula returns “own”; the group computes [label+"S",label+"E"]. Loading label=L gives [LS,LE]; writing M gives [MS,ME].
A throwing formula and a one-element result each produce one failure at /period per tested settlement. Values survive, including a subsequent endDate=B write. Product also throws `EXPRESSION_THREW` to the caller; reference returns a `derived` failure.

**4. Group injectTo.** Group-specific input and firing cadence: not documented. MODEL line 176 specifies one absent input; the owner’s record explicitly requires the current tuple at attachment and whenever it changes.
Both: calls by operation (load, endDate=B, startDate=Z, period=[X,Y], clear) were [∅], [], [], [], []. Returning {'../label':'receipt'} populated label on load.
Returning a malformed write to ../period together with that receipt reported `INVALID_VIRTUAL_NODE_VALUES` and still wrote label. Only the valid sibling effect committed, as the record specifies.

**5. Watch direction.** The consumer expressions guide says “Their values reach the input as `watchValues` and join the dependency set of the node's `derived` expression.” Group-specific behavior is not documented. MODEL line 176 and the record specify absence when watching the group address.
Product: group watch ['../endDate'] delivered [∅] → [B] → [Y] → [∅] to the mounted input. Watching label on a group with a constant tuple formula updated group.watchValues but did not overwrite a manually edited member or refire the group handler. Reference refused even the watch-only group: `Outside the reference: options.virtual.period.controls`.
Both: label with constant derived and watch ['../period'] retained a manual edit through member and group writes. Product label.watchValues stayed [∅].

**6. Group flags.** Doc: “While the group's `active` is false these declarations do not apply.” MODEL line 186 says group activation neither attaches nor detaches members. The three presentation flags’ reach is not documented for groups.
Both: active=false hides the group from live lookup (reference isLive=false); startDate and endDate stay live, and endDate=B commits.
Product: independently setting visible=false, readOnly=true, or disabled=true changes exactly that flag on period; both members keep their ordinary flags. The reference refused each schema with `Outside the reference: options.virtual.period.controls`.

**7. External reads and reevaluation.** External group-path semantics: not documented. MODEL line 176 and the record say expressions, conditions and external consumers read absence; a member is not a dependency of that read.
Label’s instrumented active and derived expressions both read ../period as ∅. Its JS handler read the same sibling via ctx.parentValue.period (the handler API supplies the parent object). At load each ran once; derived returned “absent”.
On endDate=B, tuple write and clear, product ran none of the three again; reference ran only the condition once per operation, always with ∅. Both reran the handler on an explicit label edit, still reading ∅.

**8. Exit policies and validation.** Doc: “requiring `period` is not a substitute for requiring its stored fields” and “An issue addressed to a stored field belongs to that field”. Group exit-policy behavior is not documented. MODEL line 176 describes a source-less group.
Product: close/reopen via label after setting B. Group inactiveValue resolver ran once with ∅ and returned [Q,R]; members stayed [A,B] throughout. Group unsetOnInactive=true also preserved both. Reference refused each control with `Outside the reference: options.virtual.period.controls`.
Product with AJV 8: required endDate attached a required issue only to /endDate and cleared on B. minLength on startDate attached only there. Requiring period attached a required issue to /period even with both members filled; period.isRequired remained false. No automatic aggregation of member issues appeared in period.errors.
Reference: both required schemas and the minLength schema loaded; its step API has no validation operation or node-error display. These product results have no reference validation verdict.

**9. Absence, reset and arrays.** Doc: “Inactive or absent constituents contribute `undefined` to their own tuple slot” and reset “displays the loaded constituents”. MODEL lines 176 and 411 specify slots and scoped reset; the record assigns the node its tuple. Array-specific placement is not documented.
Both: absent endDate → [A,∅]; a supplied but inactive endDate also read ∅, restored “held” on activation, and returned to ∅ on deactivation. A member declared only in an unselected fragment gave an empty slot. A wholly undeclared field was refused: product `VIRTUAL_FIELDS_NOT_IN_PROPERTIES`, reference `Outside the reference: options.virtual.period`.
Both: after a tuple edit and independent label edit, reset(/period) restored [A,∅] and preserved label. With two array items, /0/period followed member writes, scattered [X,Y], and reset to [A,∅]; item 1 kept its original endDate.

## Reproduce

Run from `$VERIFY/packages/canard/schema-form`. The supplied loader selects the designated reference overlay. The script runs each schema independently on both engines, then renders the product FieldInput in jsdom. Probe (original evidence: probe.mts) · Per-operation results (original evidence: runs.jsonl).

```sh
TSX_DISABLE_CACHE=1 node --import tsx --import $EVIDENCE_ROOT/ref-gates/register.mjs $EVIDENCE_ROOT/vgroup-points/probe.mts
```
