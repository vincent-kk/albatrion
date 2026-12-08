# Replay representation exemptions

| Exempt representation | Base observation |
| --- | --- |
| `instancesBySlot` backing representation | Base `get(slot)` on the union of slots reached in either mount, including the layout directories. |
| Map and Set subclass backing properties | Base `size` and ordered iteration, including Map lookup of each iterated key. Native collections also retain own keys such as `origins`. |
| `Error.stack` | Base `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | Base reference partition and shared authored function identity. Compiled function text includes bundle bindings. |
| Object identity in the three `compareProperties` calls of `compareDefaultReplay.ts` (view, solved, outcome) | Base values, order and key sets. Every other capture, the late views and outcomes included, keeps its object labels. |
| Object identity of a node's `__selectedDeclarationIds__` in the handed-out node channel (`observeHandedOut.ts`) | Base content. The node holds its own copy, kept while its content is equal; the base assigns the reading's array raw, so it cannot be this identity's oracle. `defaultReplaySelectedIds.test.ts` judges it against the tip with borrowing off. Only this property name on a node: payloads, values and every other node property keep exact identity. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.

## Taint boundary

An object is a model value iff it is caller-supplied data or the return of a listed model-value producer (entry copy and the projection, source, merge, load-protection, array-verb, and publish value builders), or is reachable from one through plain data; no listed producer may return an engine container.

The judge marks M (closed over plain data) on every listed producer's return, ignoring primitives, and reports a handed-out object reachable from the channels iff it is in none of M and classes 2 to 4.

The complete producer registration is in `modelValueProducers.ts`. The publication sharing taps only model-value call sites. The package's shared frozen empty object may stand for an empty object value or an empty context.

The three context holders retain the last accepted reference: `sameModelValue` in the operation's context gate keeps the preceding object for an equal request and accepts the supplied reference for a changed value.

Class 2 admits the exact node identities allocated by blueprint construction, including deferred recursive layouts. Decision 7 admits the exact engine-created empty context that replaces an absent caller context (class 4); this initial reference follows the same accepted-context rule on later requests.

The installed-source producer marks ordinary results. Delivery's optional comparison reader can return private tokens and is outside class 1. Eligible producer results admit Date, File and Blob as opaque leaves. The shared empty rank array remains reportable when handed out.
