# Replay representation exemptions

| Exempt representation | Base observation |
| --- | --- |
| `instancesBySlot` backing representation | Base `get(slot)` on the union of slots reached in either mount, including the layout directories. |
| Map and Set subclass backing properties | Base `size` and ordered iteration, including Map lookup of each iterated key. Native collections also retain own keys such as `origins`. |
| `Error.stack` | Base `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | Base reference partition and shared authored function identity. Compiled function text includes bundle bindings. |
| Object identity inside the view, solved and outcome channels | Base values, order and key sets. These channels never leave the engine; what it hands out (node properties, listener payloads, root outputs, whether `published` is the previous view) is compared with base identity. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.
