# step-wave-engine

Use this Lean 4 model to decide what a schema-form operation should produce. Give it a schema, the original input and an ordered sequence of edits. Compare the implementation with the model at the **first wave where they differ**. The table shows input component readings and requested writes before each transition. Check `Engine.publicField` for a field and the path in `Engine.root` for an expression.

The unit of comparison is **one input between two settled states**. Initialization has no previous state. Rendering, notification timing and JavaScript side effects belong to the application.

## Run a reference case

Run Lake from `packages/canard/schema-form/models`. The [toolchain](lean-toolchain) pins Lean 4.37.0. The [Lake project](lakefile.toml) has no external package dependencies.

```sh
lean --version
lake build Wave.StepWave.Engine Checks.Blueprint.Contract.Regression
lake env lean -M2048 -T200000 Checks/Blueprint/Contract/Replay.lean
```

[Replay.lean](Checks/Blueprint/Contract/Replay.lean) uses [PriceByRef.json](Checks/Blueprint/Contract/PriceByRef.json) and [PriceInputs.json](Checks/Blueprint/Contract/PriceInputs.json). Both `price` and `quantity` refer to the same declaration, which supplies a default of 2. The local default for `price` is 3. The formula for `total` reads both siblings.

| input | wave | #/price | #/quantity | #/total | derived | inject | fixed |
| --- | --- | --- | --- | --- | --- | --- | --- |
| boot | 0 | 3 | 2 | undefined | #/total=6 | - | false |
| boot | 1 | 3 | 2 | 6 | - | - | true |
| merge 1 | 0 | 3 | 4 | 6 | #/total=12 | - | false |
| merge 1 | 1 | 3 | 4 | 12 | - | - | true |
| overwrite 2 | 0 | 5 | 2 | undefined | #/total=10 | - | false |
| overwrite 2 | 1 | 5 | 2 | 10 | - | - | true |

**Why compare wave 0?** Merging `{"quantity":4}` keeps the previous total of 6 while the formula requests 12. Overwriting the object with `{"price":5,"quantity":2}` drops the omitted total before the formula requests 10. A test that checks only the final products would miss an implementation that retained the old total on overwrite.

- `off` means the path has no active field. `undefined` means the field is active and has no readable value. A dash in a request column means there is no write.
- A request can be masked by protection or superseded by a later request. Look at the next row to see its effect.
- `fixed=true` marks the state available to the next command. [Regression.lean](Checks/Blueprint/Contract/Regression.lean) also checks the table against inline declarations with the two defaults supplied explicitly. Run `lake build` to check the entire project.

## Core axioms and definitions

These are the **premises of the form contract**. Lean expresses them through data types, functions and explicit hypotheses. The project declares no additional Lean `axiom`. The [guarantees below](#what-the-proofs-guarantee) state what follows from those definitions.

### 1. A schema describes possible fields. A layout selects occurrences.

| Term | Meaning for an implementation |
| --- | --- |
| [Schema graph](Checks/Blueprint/Contract/Graph.lean) | Declarations and reference edges describe the expression. Keep inactive candidates available for later selection. |
| [Address](Wave/StepWave/Tree/Types.lean) | A path of object keys and array indices. A declaration pointer identifies a provider. A data address identifies one use of it. Resolve relative expressions at that use. |
| [Layout](Wave/StepWave/Form/Structure/Layout.lean) | A successful traversal pairs each active data address with its ordered declarations. A failed traversal yields no layout. The active data tree must be finite even if the graph is cyclic. |
| [Program](Wave/StepWave/Form/Program.lean) | The graph plus interpretation, defaults, expression and handler bindings, traversal limit, address conversion, ordering, routing and protection policies. These inputs must agree across runs. |
| [Frame](Wave/StepWave/Form/Settlement/Transition.lean) | The stored root, selected layout, protection information, previous observations and parent-owned data at one wave. The public root alone cannot reconstruct an intermediate frame. |

An active field must satisfy [every applicable activation guard](Checks/Blueprint/Contract/Activation.lean), including those on a reference target, its use site and parent controls. Excluded fragments supply no guards. Evaluate a field's relative paths at the occurrence and a parent's `controls.fields` paths at the parent.

An **open alternative** is a `oneOf` or `anyOf` branch without a selector. It contributes fields independently of validation. Its own settings apply only when exactly one declaration leads to the field. Count applicable declarations from both groups and from outside them, even when they omit the setting. An open alternative on the field itself already shares the address with the field declaration. Expanding a single declaration through `$ref` or `allOf` keeps it a single declaration at that address. Count again at each child key or array position.

**Field types depend on where the alternatives appear.** [Classify each group](Checks/Blueprint/Contract/Parts.lean) on the field itself before evaluating its selectors. A group can have selectors even when none currently matches.

- If every branch is open, resolve references, `allOf` and nested groups within each branch. Take the union of their allowed types. An unrestricted branch admits every type in that union.
- If any branch has an activation guard or a discriminator tag, only selected branches restrict the field's type. Intersect their constraints. Before the first selection or when no selector matches, that group leaves the field's type unrestricted. This keeps the value used to select a branch readable under the other declarations.

[Intersect](Wave/Schema/Declarations/Effective.lean) each group's result with the field's own `type`, other groups and other declarations at the same address. Child declarations and the eligibility of settings follow their own rules. Validation still uses the original schema.

**Each open branch supplies only the children its own types allow.** Before combining types, check the branch's applicable declarations together. Only branches that admit objects can supply properties, and only those that admit arrays can supply positions. Preserve this restriction at every nested group. For example, a [`null` branch](Checks/Blueprint/Contract/OwnAlternatives.lean) cannot supply a field `z` to an object from another branch. A supplied `z` can remain an extra on that object. A selected fragment inside the branch can still supply a setting such as `default: null` to the parent itself.

With [`controls.discriminator: "kind"`](Checks/Blueprint/Contract/Tags.lean), each group needs at least one tagged branch. A branch that admits objects before the first guard evaluation can supply a tag through `properties.kind`. Follow [references and unconditional `allOf` fragments](Checks/Blueprint/Contract/Discriminator.lean) on both the branch and the tag declaration. Keep the scalar values common to all supplied `const` and `enum` constraints. An empty intersection or overlapping tags across branches prevents compilation. Tags found only in conditional fragments or nested choices cannot select the outer branch. A tagged branch must also satisfy its own guard. An untagged branch follows its own guard or stays open, so it can contribute alongside a tag match.

| Where the types appear | What the field accepts |
| --- | --- |
| `p` contains `"anyOf":[{"type":"string"},{"type":"null"}]` | A string or `null` |
| The same `p` also requires `"type":"number"` | No type. The active field reads as `undefined`. |
| Two applicable parent branches declare `properties.p` separately | Both declarations apply. If one requires an object and the other an array, `p` reads as `undefined` in either order. A host can report a conflict separately. |

Run [OwnAlternatives](Checks/Blueprint/Contract/OwnAlternatives.lean) for [T1–T20](Checks/Blueprint/Contract/OwnAlternatives.json) and [MixedAlternatives](Checks/Blueprint/Contract/MixedAlternatives.lean) for [V1–V8](Checks/Blueprint/Contract/MixedAlternatives.json). T19 keeps a string readable through both condition changes. A stored `null` reads as `undefined` only while the string branch is selected. In V2 and V5 the empty object is omitted from the public output while its `kind` field remains editable. [GroupLaws](Checks/Blueprint/Contract/GroupLaws.lean) covers the type restriction of one group and preservation of declaration order for fixed guard readings.

**A selector grants eligibility only to the fragment it selects.** An `if` selects its own `then` or `else`. With neither arm present, it has no effect on settings. Declarations beside `if` retain their existing eligibility. Selected fragments can provide settings even inside an open alternative, including at nested fields and array rows. This also applies to fragments selected by `controls.active` or a discriminator. A further open alternative inside a selected fragment follows the same counting rule.

Choose the last eligible provider of each keyword independently, including `default`, `derived`, `inject` and each output option. [Declaration ranks](Checks/Blueprint/Contract/Parts.lean) compare lexicographically from the root. At each level, properties and items precede `allOf`, then `then` or `else`, `oneOf` and `anyOf`. A shorter prefix comes first. When comparing declarations for the same field, ignore property and item positions but keep fragment indices. Equal ranks preserve collection order, with the `$ref` target first and the use site last.

Run [Alternatives](Checks/Blueprint/Contract/Alternatives.lean) for the [39 input forms](Checks/Blueprint/Contract/Alternatives.json). In Q9b two open declarations of `p` supply no injection. In Q9c the outside handler writes `11`. In Q11 both activation guards still apply. In Q14c and Q14d the selected fragment sets the entry default to `5`. When the fragment turns off, the field stays active and keeps `5`. In Q14e the fragment starts off and the field starts at `3`.

Run [AlternativeSelection](Checks/Blueprint/Contract/AlternativeSelection.lean) to check 960 combinations of conditional arms, validator bindings, references, nesting and sibling declarations. The separate injection traces show that adding an inert `if` keeps the outside write of `11`, while switching between two selected arms changes the requested write from `33` to `44`.

For example, [the reference ordering checks](Checks/Blueprint/Contract/Ranking.lean) start with an empty object. The target `D` declares a default of `2` for `m`, and the use site `p` declares `3` for the same field. The field `p.m` starts at `3` regardless of where `D` lists its other properties. If an active `allOf` fragment in `D` supplies the `2` instead, the fragment has higher precedence and `p.m` starts at `2`.

### 2. Storage, input and public reading have different meanings

- **Storage.** [Value](Wave/Algebra/Value/Basic.lean) has six kinds. They are number, string, boolean, null, object and array. `Raw N = Option (Value N)` adds absence. An absent object member has no binding. A vacant array position counts toward length, so `[undefined]` has one position and `[]` has none.
- **Input.** [Input.merge](Wave/Algebra/Input/Basic.lean) recursively applies named members to the old object. An omitted key survives. Explicit `undefined` removes that key. `overwrite` merges into absence. Both operations replace an array supplied as a whole. [Writing below an index](Wave/StepWave/Form/Input/Basic.lean) preserves length. Use `insert`, `remove`, `push`, `pop` or `clear` to change the number of positions. Track [surviving rows](Wave/StepWave/Form/Input/Movement.lean) by their origin when indices move. [Whole-array replacement](Wave/StepWave/Form/Input/Replacement.lean) restarts descendant observations.
- **Reading.** [Interpretation.apply](Wave/Schema/Interpretation/Basic.lean) keeps an allowed kind. Otherwise it tries the configured conversion, preferring an available permitted string conversion, and checks the result. An unreadable value yields absence. Reading preserves the stored original.
- **Ownership.** [Engine.live](Wave/StepWave/Form/Settlement/Boundary.lean) tests field presence. A parent can expose extra data or terminal contents without creating child fields. When a declaration claims an extra key, [pruning](Wave/StepWave/Activity/NestedExtras.lean) removes the conflicting extra. It does not become the field's original.

| Read | What the caller receives |
| --- | --- |
| `Engine.field` | The input component's value. A branch collects its children's outputs before applying its own output options. Defaults, protection and the first derived evaluation test presence before the target's own omission. |
| `Engine.publicField` | The public value of a field with a local reading. A path without a field has no `publicField` reading, even if the parent exposes an extra at that path. |
| `Engine.root` | The assembled public tree for conditions, `derived` arguments, the handler's root lookup and whole-form validation. Supply the corresponding subtree to each `if` predicate. |

[`options.omitEmpty`](Wave/StepWave/Form/Output.lean) defaults to `false` for direct array items and `true` elsewhere. The actual data path determines the default, even when two fields share a schema through `$ref`. An explicit setting applies only to that field. When enabled, an empty string, object or array contributes no value to the parent. The root keeps empty containers. For example, pushing `{"name":""}` into an empty array of objects with a declared string field `name` gives `[{}]`. Validation receives an object with a missing key.

[An omitted array item](Checks/Blueprint/Contract/Output.lean) leaves a vacant position. It reads as `undefined` during calculation and serializes as `null` in a JSON array. An explicit `null` is a value.

[Public paths](Checks/Blueprint/Contract/PublicPaths.lean) can reach parent-owned extras and terminal contents. A change to a subscribed path can trigger `derived` without creating a child field or event. An `inject` root lookup creates no subscription. Frozen originals stay private.

`options.omitTrailingEmpty` defaults to `false`. Enabling it trims consecutive vacant positions, `null`, `""`, `{}` and `[]` from the end of the public value of both branch and terminal arrays. The stored length stays intact. Branch rows remain editable. For example, with `items.default` set to `{}`, calling `push()` on an empty root array creates one editable row. The public array is `[]` with trimming enabled and `[{}]` otherwise. A hand-built `Program` with `output := none` skips output filtering.

### 3. An input is atomic. Entry and protection have separate roles.

Apply the [whole command](Wave/StepWave/Form/Input/Basic.lean), evaluate structure once and supply values for entering fields. That gives wave 0. At initialization the [first snapshot](Checks/Blueprint/Contract/Commands.lean) interprets the supplied input before applying guards or defaults. Use unconditional declarations, including fixed references and unconditional fragments, for initial type conversion and output options. A gated fragment cannot determine the reading used to decide whether to select it. [Traversal](Wave/StepWave/Form/Structure/Snapshot.lean) follows the local tree while guards sample the public tree.

[Entry](Wave/Schema/Lifecycle/Basic.lean) keeps a readable original and uses a readable default when the original is unreadable or absent. Test both before applying the field’s own omission option. If neither is readable, keep the original. A continuing field can stay empty after a deletion. Reset reuses the saved initial input. A new row receives its own input and applicable defaults, so removing and pushing a row cannot replay an initial value just because the index matches.

When a child enters, [check the entire path](Wave/StepWave/Form/Laws/Entry.lean). A key requires an allowed object. An index requires an allowed array and an existing position. Create a missing or unreadable object only when needed to hold a supplied child value. If `o.y` enters with default `5` under an object-only `o`, absence, `null` and an unreadable number all yield `{"y":5}`. If `o` accepts `null`, preserve a readable `null`. The same criteria govern initialization, direct edits, later waves and vacant rows. [EntryAudit](Checks/Blueprint/Contract/EntryAudit.lean) compares these cases.

A [terminal](Checks/Blueprint/Contract/Terminal.lean) keeps its validation schema, including `properties`, `items` and `prefixItems`. The flag leaves type constraints intact. The terminal owns its contents directly, so child fields cannot apply conversions, defaults or output options. When a continuing field [switches ownership](Checks/Blueprint/Contract/TerminalTransfer.lean), transfer the stored original. Transferring the displayed value would lose information such as the string behind a numeric reading. Previously frozen children stay private. If a [frozen child](Checks/Blueprint/Contract/FrozenTransfer.lean) holds `99` and the terminal receives `5` at that key, reopening the branch while the child is off exposes `5` as an extra. When the child returns, it recovers `99`. Entry protection follows readable originals and entry defaults. A concurrent calculation gains no protection from entry.

Distinguish a frozen key from a replaced parent. If `p.s.f=99` is frozen and terminal `p` receives `s=5`, the number blocks the path to `f`. When the branch [reopens](Checks/Blueprint/Contract/Transition/Regression.lean) and `s` takes its default `{}`, enabling `f` yields `undefined`. Keeping the original object through that transition restores `99`.

For a [new position](Wave/Schema/Lifecycle/Array/Basic.lean) created by `push()` or `insert(i)` without a value, apply item and child defaults first. If the item still has no value, use the intersection of the types allowed by the active declarations, including references and fragments. Create `{}` only for object alone and `[]` only for array alone. All other cases leave a vacant position, including `["object","null"]` and `items: {}`. An explicit `null` counts as a supplied value. Moving a position, deleting a value and replacing the entire array never trigger this fallback.

If the item is inactive, use the fixed declaration at the insertion index. If the insertion hides the array itself, use its immediately preceding declarations. For each declaration, consult `prefixItems` at that index or fall back to `items`. A push uses the old length. Apply child defaults when the children enter.

[Protection on entry](Checks/Blueprint/Contract/OwnerClaims.lean) follows the field’s own readable original or default when the program allows it. A container created solely to hold a child default gains no protection of its own. A parent’s protection for an extra key expires when a field claims it. A continuing field keeps its observations across inputs and starts without a hold of its own.

[Protection](Wave/Algebra/Value/Protection/Basic.lean) limits the effect of calculated writes during settlement. A protected scalar retains its value. A protected object retains its object kind. A protected array retains its kind and length. Descendants retain their values where the protection mask marks them. A vacant position can still receive a calculated value. A protected target can still have a request in the trace.

When a branch becomes a terminal during settlement, carry each [protected path](Wave/StepWave/Form/Input/Interior.lean) into the terminal. Protecting `rows[0].x` alone leaves its siblings and the length of `rows` open to writes. Apply this rule to all owners that change together.

For [supplied objects and arrays](Checks/Blueprint/Contract/BoundaryAudit.lean), keep the previous declarations along the path. Extend missing paths with unconditional declarations from the destination, even inside a previously occupied position. Apply conversion and omission there before evaluating the first guards. If `mode` is unconditional and a fragment declares `v` when `./mode === 1`, supplying `{"mode":1,"v":3}` gives `v` the value `3` at wave 0. If the fragment first claims an extra key in a later wave, the ordinary collision rule still applies.

A [conditional fragment](Checks/Blueprint/Contract/ContainerReading.lean) alone cannot guarantee input retention. All guards in a structural evaluation share one snapshot. A key already classified as an extra is discarded when a field claims it, even during settlement of the same input. To preserve a value while its field is hidden, declare the field in `properties` and use `controls.active`. Its hidden original is then absent from the parent's output. The alternative first readings in the comparison are experiments only.

When an object first arrives, [the parent receives the edit](Wave/StepWave/Form/Input/NestedEdit.lean) under the declarations in effect after the edit if it stays active. If the edit hides the parent, its previous declarations receive the last write. In both cases, children active just before the edit also receive their last write.

Suppose only a fragment declares `p.v`, and its condition is `/g !== 1`. Start with `{"p":null}` where `null` is allowed, so `p.v` has no field. Merge or overwrite with `{"g":1,"p":{"c":1,"v":4}}`, then set `g` to `0`.

| Condition on `p` | After the merge or overwrite | After setting `g` to `0` |
| --- | --- | --- |
| Always active | Only the fragment turns off. The parent exposes `v:4` as an extra. | The field claims the key, removes the extra and reads `undefined`. |
| `controls.active` is also `/g !== 1` | The parent turns off with the fragment. Its previous declarations retain `v:4` while hidden. | The parent and fragment return together. The field reads `4`. |

The first row also applies when `p` starts with an allowed number. If `p` starts missing or as `{}` in [the always-active form](Checks/Blueprint/Contract/Transition/Regression.lean), the child is already active. It receives the last write before hiding and returns with `4`.

For [moving rows](Checks/Blueprint/Contract/MovingRows.lean), keep the previous declarations at each destination ancestor. Fill gaps from the surviving source paths and the moved data where the destination declares those paths unconditionally. Include the stored contents of terminal owners in the moving row's first reading. Protect the row’s originals independently of this first reading. A frozen child can move through a position without a declaration and return without becoming public there.

[Extra keys](Checks/Blueprint/Contract/RowOwners.lean) move with their owner. Deleting a row value leaves its position vacant and removes the extra data owned by that subtree. Replacing the object with a scalar or array also removes its extra keys. Editing a child preserves the parent's other keys. When an object first opens after being hidden at initialization, a key declared only by an unselected fragment remains extra data. Retain it until a field actually claims it.

[Object commands](Checks/Blueprint/Contract/MixedRows.lean) replace each supplied array as a whole. All replacements and sibling edits share one structure evaluation. Each replaced row starts with fresh observations. If the same input hides an active array, the array retains the new original. If it stays hidden throughout a merge, the supplied key belongs to its parent and the frozen original survives. Later activation discards a conflicting parent-owned key. The input is supplied once.

### 4. A wave reads one snapshot and commits ordered requests

For a program `a` and frame `t`, [Program.wave](Wave/StepWave/Form/Program.lean) is defined by `a.wave t = a.commit t (a.requests t)`. Both controls compare [observations](Wave/StepWave/Integrated/Observation.lean) from the current snapshot with those saved from the previous one.

| Control | Observation while active | When it issues a write |
| --- | --- | --- |
| `derived` | Declaration identity and ordered readings of the subscribed paths | On a changed observation, evaluate the formula. On the first observation, evaluate only if the target has no readable value. An absent result issues no write. |
| `inject` | Handler declaration identity and the declaring field's own reading | On a new or changed observation, run the handler. It may inspect the current root, return no entries or explicitly clear a permitted destination. Reading another field through the root creates no subscription. |

A change of provider can change the observation even if the values agree. An inactive control has no current observation. Identify providers by declaration site, without comparing JavaScript functions.

1. Compute the requests from the same readings. Route injections against the proposal after derived writes and preceding routed entries. The callbacks still see the original snapshot.
2. Apply derived writes first, then permitted injections. [Order the sources](Checks/Blueprint/Contract/Bind.lean) by the winning handler's full declaration rank, numeric array indices and layout order. Keep property and item positions in this rank because they order writes from different fields. Preserve each handler's entry order. A later injection can supersede a formula. Preserve [order for overlapping paths](Wave/StepWave/Form/Laws/Schedule.lean). Partition field data and parent-owned data, then apply protection.
3. Evaluate structure once on the proposal, supply entering fields and save the observations that triggered this wave. At a surviving parent and position, a child inactive at both ends of this wave [retains its previous original](Wave/StepWave/Form/Input/Frozen.lean). Check this on each wave, including [writes through a parent](Checks/Blueprint/Contract/Frozen.lean). The next wave can see the changed layout or readings.

Keep track of [which original survives](Wave/StepWave/Form/Input/Origin.lean) as you apply the ordered requests. In the [deletion comparison](Checks/Blueprint/Contract/Transition/Regression.lean), writing `{"c":1}` to `p` preserves its frozen child `f=99`. Deleting `p` first and then writing the same object in that wave leaves `f` empty when it returns. Collapsing the requests into one final write loses this distinction. Replacing a whole array also ends the previous rows' ownership, even at the same length.

### 5. Settlement is a checked fixed point

A frame is settled when `a.checked t = some t`. Compare structure and the two observation histories over current and previously observed paths. Equal watched values or an empty request list alone cannot establish settlement.

Import [Wave.StepWave.Engine](Wave/StepWave/Engine.lean) for direct Lean use. Call `boot` for initialization, `edit` for scalar writes and deletions along object keys under an existing object root or `attempt` for a prepared frame and a finite list covering prior observations. Keep the outcome alongside the state returned by [retain](Wave/StepWave/Form/Settlement/Recovery.lean). Prepare array replacements, including arrays inside object commands, with [Commands.submit](Checks/Blueprint/Contract/Commands.lean). The `edit` shortcut can leave stale row data outside its intended domain.

| Outcome | Meaning | State available to the next input |
| --- | --- | --- |
| `some (some t)` | Reached a settled frame | Publish `t` and keep the original reset input. |
| `some none` | Structure failed, possibly before wave 0 | Keep the last settled state. |
| `none` | The wave budget ran out | Keep the last settled state. |

Failed initialization leaves no form. Budget exhaustion is a bounded execution error. Proving divergence would require ruling out every reachable fixed point for that run.

[OutputFeedback](Checks/Blueprint/Contract/OutputFeedback.lean) shows why an unchanged input and empty request lists can still produce a wave limit error. With `{"s":""}`, an `if` tests whether `s` is present and the `else` branch disables omission on `s`. The two layouts alternate. For this validator and structural limit 2, `failedBoot` proves exhaustion for every finite wave budget. The same schema settles with `{"s":"a"}`.

## Replay an implementation case

After the first build, create `Cases/` here. Copy the two example JSON files to `Cases/Schema.json` and `Cases/Inputs.json` and put this code in `Cases/Case.lean`. Lean resolves `include_str` relative to that file.

```lean
import Checks.Blueprint.Contract.Scenario
import Checks.Blueprint.Contract.Services

open Checks.Blueprint.Contract

def result := Scenario.run Services.host 4 2
  (contract_json% (include_str "Schema.json"))
  (contract_json% (include_str "Inputs.json"))

#eval IO.println (Scenario.render result)
```

Run `lake env lean -M2048 -T200000 Cases/Case.lean` directly. The default build covers `Wave/` and `Checks/`. In `Scenario.run Services.host 4 2`, the [structural limit](Wave/StepWave/Form/Structure/Expansion.lean) counts field occurrences per traversal. The example visits four, including the root. The wave budget allows two transitions per input. Wave 0 is the starting frame. Check for a rendered `error` even on a successful process exit.

Replace the schema and [input script](Checks/Blueprint/Contract/PriceInputs.json) with the case to compare.

For a short diagnostic prefix after budget exhaustion, keep the same starting frame and cap the number of rows. Repeated reads of a functional object can replay earlier waves. Use `Memo.save (Memo.wave a s)` for the successor if the prefix is expensive. [Memo.save_eq and Memo.wave_eq](Checks/Blueprint/Contract/Memo.lean) prove that this gives the same state as `a.wave s`. Keep the checked search for the final outcome.

| Input | How to use it |
| --- | --- |
| `initial` | Supply the original data. Use `{"reset":true}` to replay it. |
| `watch` | Select columns only. Use `[]` for the root, `"price"` for a direct child and `["rows",0,"q"]` for an indexed path. The string `"0"` denotes an object key. Watch parent and child separately when ownership matters. |
| `steps` | Preserve command order. Use `{"push":["rows"]}` or `{"insert":["rows",0]}` to add an item without supplying a value. Use `{"push":["rows",{}]}` to supply an empty object. Other examples include `{"set":["price",5]}` and `{"delete":["price"]}`. Use `{"set":["rows",[{}]]}` to replace an array directly or `{"merge":{"on":1,"rows":[{}]}}` to replace it alongside another field. See [Commands.lean](Checks/Blueprint/Contract/Commands.lean) for accepted inputs. |

### Match the adapter to the application

[compile](Checks/Blueprint/Contract/Bind.lean) turns a supported document and a `Host` into a `Program`. The example adapter accepts object-form schemas in one document, local JSON Pointers, `$defs`, type lists, objects and arrays. Supported defaults are scalars and empty containers (`{}`, `[]`). Its numbers are natural numbers. Expressions observe numbers or absence. External references, nested `$id` and `additionalProperties: false` fall outside this adapter. The form root must stay active. Omit `controls.active` or set it to `true` on the root and its reference chain. The adapter rejects a condition or `false` there.

- **Expressions and handlers.** [Services.host](Checks/Blueprint/Contract/Services.lean) recognizes a small dictionary of `active` and `derived` strings. For `inject`, bind a Lean handler at the owning schema pointer and specify routing and permissions. The JSON file cannot carry a JavaScript closure.
- **Injection destinations.** Resolve each external path segment with [`Route.coordinate`](Wave/StepWave/Form/Binding/Route.lean) using the declarations selected for this wave and the value just before the write. Reserve `.field` for already resolved addresses. A name below a number-only field or an array invalidates that request alone. Leave the value and its ancestors untouched. For an allowed extra such as `/box/t` under an absent object, check the [owner's permission](Checks/Blueprint/ExtraRoute.lean) separately because `bindPath` follows declared paths only.
- **Object keys.** The empty-object check needs a list covering every possible key. `Scenario.run` combines declared names with keys in the input script. Include extra keys created only by callbacks in `Host.extraKeys`. When compiling directly, use `compile (Scenario.withKeys host script) fuel doc`. A missing key can make an object with extra data look empty.
- **Form control and validation.** Controls can select fields without a validator. For validator-dependent `if` branches, supply a matching predicate for the current subtree. [Conditions](Checks/Blueprint/Contract/Conditions.lean) shows the difference with and without the plugin. [Discriminator](Checks/Blueprint/Contract/Discriminator.lean) shows a missing or unknown tag retaining the common fields and the tag field. Run full JSON Schema validation separately on public readings.
- **Recursion.** [Compilation](Checks/Blueprint/Contract/Parts.lean) rejects cycles that expand a declaration at the same data address, even through guarded fragments or validator-enabled `then` and `else` branches. The validator owns the `if` predicate. References through a property or array position descend to a new address and remain subject to the structure limit.
- **Coverage.** Check [references](Checks/Blueprint/Contract/References.lean), [initial interpretation and injection](Checks/Blueprint/Contract/Agreement.lean), [late entry](Checks/Blueprint/Contract/Calculated.lean), [terminal values](Checks/Blueprint/Contract/Terminal.lean) and [row movement](Checks/Blueprint/Contract/Rows.lean) for comparable cases. A missing host binding or rejected command leaves that behavior untested.

When submitting commands directly, build `let compiled ← compileInput (Scenario.withKeys host script) fuel doc` once. Pass `compiled` to `Commands.submit` so the first reading can use the unconditional paths. Use `compiled.program` for `Commands.start`, `Scenario.settle` and engine queries. `Scenario.run` handles both steps.

### Time repeated runs

The [scenario cache](Checks/Blueprint/Contract/Memo.lean) uses the output key list when saving each root. This avoids replaying past reads when a hidden array returns. Missing names still use the original lookup. [Scenario.trace_eq](Checks/Blueprint/Contract/Scenario.lean) preserves the recorded intermediate states and the search outcome at every wave budget.

Run `lake build memoBench` followed by `.lake/build/bin/memoBench base visible direct delete twice three wide target`. Each case runs twice with a structure limit of 40 and a wave limit of 8. The executable checks that both tables match and prints them once. The target uses 20 property declarations, three rows and six commands. Timings exclude the build and printing.

## What the proofs guarantee

| Lean result | Scope |
| --- | --- |
| [Boundary.agrees and Boundary.observes](Wave/StepWave/Form/Settlement/Boundary.lean) | When an address round-trips through the key codec, the evaluator's local read matches the interpreted source. If the root is active and its address also round-trips, the observation equals the channel applied to the corresponding path in `Engine.root`, including paths without a field. |
| [Output.positions_kept](Wave/StepWave/Form/Output.lean) | For an assigned branch array with an in-bounds index and trimming disabled, output preserves length and the position carries exactly its child's contribution. |
| [Program.verified](Wave/StepWave/Form/Program.lean) | The finite stability test is equivalent to the checked fixed point when the layout is valid, prior keys cover earlier observations, inactive fields hold no protection and parent-owned data is already pruned. |
| [Overwrite.priority and Overwrite.sameOrigin](Wave/StepWave/Form/Laws/Overwrite.lean) | Under the field path and intervening write hypotheses, a later covering write gives the same proposal. Equal proposals and equal surviving originals suffice for equal committed states. |
| [Transition.openingCut](Checks/Blueprint/Contract/Transition/TransferLaws.lean) | At a live field path, if the current original's kind or array length blocks the next step, the final merge reads only the new supply there. This premise excludes an absent original. |
| [Transition.success](Wave/StepWave/Form/Settlement/Transition.lean) | For a prepared start, a successful attempt returns a checked fixed point. This guarantee leaves open whether a given input reaches one. |
| [Recovery.failure](Wave/StepWave/Form/Settlement/Recovery.lean) | If the outcome contains no frame, `retain` returns the previous saved form. |
| [Scenario.sameAttempt](Checks/Blueprint/Contract/Scenario.lean) | Given a successful starting layout, discarding the trace history and key list recovers the engine attempt's outcome with the same budget. |

Lean's `#print axioms` reports only standard foundations across these results. They use propositional extensionality (`propext`), choice (`Classical.choice`) and quotient soundness (`Quot.sound`) in varying combinations.

For a discrepancy, record the schema, original value, ordered commands, bindings, both limits and full output. Compare the first differing path and wave side by side. Turn that difference into a schema-form regression test. [AGENTS.md](AGENTS.md) gives the diagnostic checklist.
