# Replay comparison rule

Internal object identity is not a contract of the engine. A replay test compares internal objects with the frozen base by value, order and key sets; a test that compares identity names the observer that reads it, or the structure invariant it guards in the tip alone.

## What still compares identity with the base, and why

| Channel | Observer |
| --- | --- |
| Node properties and object getters, listener payloads and root outputs (`observeHandedOut.ts`, `compareHandedOut.ts`) | A consumer holds nodes, reads their getters, receives payloads and reads outputs. `runtime`, `blueprintNode` and `behavior` are judged by label only. |
| Report records and thrown errors (handed-out `errors`) | The error reporter and the caller receive them. |
| Calls of authored functions and validator members (handed-out `calls`) | The author observes each call of a function they wrote, so the list is exact. |
| `publishedIsPrevious` (`compareHandedOut.ts`) | `publishRecordOutcome.ts:78` reads `published === previous` to choose what consumers are told. |
| Inject contexts, and the field context of a field with an inject (frame `injects`; late `matrix` and `samples`) | The authored handler receives the context (`invokeInject.ts:40`). |
| Effective schema labels (frame `effectiveSchema`) | `queueSchemaEvent.ts` emits a schema event when the object changes. |
| Authored function labels (`labelAuthoredFunctions.ts`) | The author receives an authored function back unchanged. |

## Engine-compiled expressions

An engine-compiled expression runs no authored code, so how many times it is evaluated is internal work: an admitted reuse of an equal earlier evaluation lowers it. `compareCompiledEvaluations.ts` judges results instead: an occurrence is one schema path evaluated at one data path, so each item of a template is its own occurrence. Every evaluation the tip makes is one the base made for that occurrence in that step or earlier with the same result; each occurrence the tip evaluates ends the step at the base's result; an occurrence it does not evaluate is judged by the values it produces (the readings' flags and every node's public flags).

A node's `__selectedDeclarationIds__` is compared with the base by content. The node keeps its own copy while the content is equal and the base assigns the reading's array raw, so `defaultReplaySelectedIds.test.ts` and the late tests judge its identity against the tip with borrowing off.

## Representations compared by an observation instead

| Representation | Observation |
| --- | --- |
| `instancesBySlot` backing representation | `get(slot)` on the union of slots reached in either mount, including the layout directories. |
| Map and Set subclass backing properties | `size` and ordered iteration, including Map lookup of each iterated key. Native collections also keep own keys such as `origins`. |
| `Error.stack` | `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | The reference partition and authored function identity. Compiled function text includes bundle bindings. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.
