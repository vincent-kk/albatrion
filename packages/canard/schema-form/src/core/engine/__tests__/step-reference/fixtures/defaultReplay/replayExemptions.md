# Replay comparison rule

Internal object identity is not a contract of the engine. A replay test compares internal objects with the frozen base by value, order and key sets; a test that compares identity names the observer that reads it, or the structure invariant it guards in the tip alone.

## What still compares identity with the base, and why

| Channel | Observer |
| --- | --- |
| Node properties, listener payloads and root outputs (`observeHandedOut.ts`, `compareHandedOut.ts`) | A consumer holds nodes, receives payloads and reads outputs. |
| `publishedIsPrevious` (`compareHandedOut.ts`) | `publishRecordOutcome.ts:78` reads `published === previous` to choose what consumers are told. |
| Inject contexts and the field context they equal (frame `injects`; late `matrix` and `samples`) | The authored handler receives the context (`invokeInject.ts:40`). |
| Effective schema labels (frame `effectiveSchema`) | `queueSchemaEvent.ts` emits a schema event when the object changes. |
| Authored function labels (`labelAuthoredFunctions.ts`) | The author receives an authored function back unchanged. |
| Compiled function reference partition (`captureReplayProperties.ts`) | None named: kept until a test shows it can be released. |

A node's `__selectedDeclarationIds__` is compared with the base by content. The node keeps its own copy while the content is equal and the base assigns the reading's array raw, so `defaultReplaySelectedIds.test.ts` and the late tests judge its identity against the tip with borrowing off.

## Representations compared by an observation instead

| Representation | Observation |
| --- | --- |
| `instancesBySlot` backing representation | `get(slot)` on the union of slots reached in either mount, including the layout directories. |
| Map and Set subclass backing properties | `size` and ordered iteration, including Map lookup of each iterated key. Native collections also keep own keys such as `origins`. |
| `Error.stack` | `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | The reference partition and authored function identity. Compiled function text includes bundle bindings. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.
