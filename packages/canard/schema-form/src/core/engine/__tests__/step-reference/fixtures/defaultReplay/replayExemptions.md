# Replay representation exemptions

| Exempt representation | Base observation |
| --- | --- |
| `instancesBySlot` backing properties | Base `get(slot)` for live and latent slots and a missing slot. This interface has no enumeration contract. |
| Map and Set subclass backing properties | Base `size` and ordered iteration. Native collections also retain explicit own entries such as `origins`. |
| `Error.stack` | Base `name`, `message` and remaining own keys. The stack includes bundle locations. |
| Function implementation metadata | Base reference partition and shared authored function identity. Compiled function text includes bundle bindings. |

Every solved and outcome own key is compared. There are currently no unit-added keys with a derived base expression.
