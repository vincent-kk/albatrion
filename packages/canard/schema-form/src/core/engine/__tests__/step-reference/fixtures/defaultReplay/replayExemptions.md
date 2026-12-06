# Replay representation exemptions

| Exempt representation | Base observation |
| --- | --- |
| `instancesBySlot` backing representation | Base `get(slot)` on the union of slots reached in either mount, including the layout directories. |
| Map and Set subclass backing properties | Base `size` and ordered iteration, including Map lookup of each iterated key. Native collections also retain own keys such as `origins`. |
| `Error.stack` | Base `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | Base reference partition and shared authored function identity. Compiled function text includes bundle bindings. |
| Object identity in the three `compareProperties` calls of `compareDefaultReplay.ts` (view, solved, outcome) | Base values, order and key sets. Every other capture, the late views and outcomes included, keeps its object labels. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.
