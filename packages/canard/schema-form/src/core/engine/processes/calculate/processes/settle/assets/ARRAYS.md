# Arrays

How the engine treats an array and its members. Read this before changing anything that installs, projects, departs or resets an array, and before answering a question about one.

## The principle

One rule covers objects and arrays. An array is an object whose properties are its indices, with a length of its own and a few verbs. What happens **inside a member** is the object rule, unchanged; only the statements under "What belongs to the array alone" are particular to arrays, and each of them follows from a property being numbered and created by data.

A question about an array is answered by running the same scene on an object first. Where the two differ and no statement below explains the difference, the array is wrong.

## The object rule a member inherits

1. **An inactive field does not exist for the consumer.** `active: false` removes the field and its value from the output. Prevents: a value the consumer cannot see deciding what the consumer sees.
2. **What an inactive field held is kept, and returns only through its own condition**, to a field of the same node type.
3. **A value does not reach an inactive target.** What a parent's departure supplies (a replacement, a clear) goes to the fields that depart, the ones active in the state committed before the departure. A field that is already inactive is not reached: its kept value stays, and a value the replacement names for it is dropped. A load and a caller's write are data and are another matter: they may name an inactive field, which keeps the value for its return.
4. **A field's own departure setting comes first**, then the nearest leaving ancestor's, then the form's default.
5. **A place the schema declares is filled by its default when its field appears empty**; a write that keeps the place and clears it is not refilled.
6. **A reset loads the original of the place.**

## What belongs to the array alone

- **The length is the array's.** A position exists exactly while its index is below the array's own length. The length is part of the array's own value and changes only when that value is installed: a load, a caller's write, a rule's write (a default, a derived result, an injection), a verb, a reset, the array's departure. A kept value never creates a position and never keeps one alive; there is no position memory beside the length. Prevents: an array declared empty returning as `[{}]` or `[null]` because something invisible sat under index 0.
- **A departure sets the length from what the array is given.** With a replacement the new length is the replacement's length; a clear gives 0; a replacement that is not an array leaves no positions. An array that leaves with no setting, or with its own keep, keeps its value and its length. A position outside the new length ends with everything below it, kept values and values a field's own setting would have kept alike. Prevents: two owners of one length.
- **A position that continues is the same member.** Its kept values and its reset original continue, and inside it the object rule applies as written above.
- **A position the departure newly supplies is a member that was there, empty, before the departure.** The object rule then applies to it like any other: a field that would have been active then takes its portion, a field that would have been inactive then gets nothing. It has no reset original.
- **A position with nothing active shows a placeholder** (`{}` for an object member, `null` for a scalar). An object omits an empty property; an array cannot, because the following indices would shift.
- **Verbs move members.** Insert, remove and move carry what a member holds (kept values, its original) with the member, not with the number.
- **A tuple needs nothing more.** A position `prefixItems` declares is a declared place like a property (rule 5), and the fill of its default is a write that sets the length.

## Scenes

`rows` has object members `{ name, memo }`; `name` is active only while `/showName` is true; `rows` is active only while `/open` is true. "Returns" means `/open` goes false and true again.

| Declaration on `rows` | Before | After the return | After `name` is active again |
| --- | --- | --- | --- |
| no departure setting | `[{name:'Kim', memo:'hi'}]`, `name` inactive | `[{memo:'hi'}]` | `[{name:'Kim', memo:'hi'}]` |
| `inactiveValue: []` | the same | empty | empty |
| `inactiveValue: [{memo:'new'}]` | the same | `[{memo:'new'}]` | `[{name:'Kim', memo:'new'}]` |
| `inactiveValue: [{name:'Lee'}]` | the same | `[{}]` | `[{name:'Kim'}]` |
| `inactiveValue: [{memo:'new'}]` | a second member too, its `name` kept as well | `[{memo:'new'}]` | `[{name:'Kim', memo:'new'}]`; the second member is gone with its kept `name` |
| `inactiveValue: [{name:'Lee', memo:'new'}]` | `[]`, `name` inactive | `[{memo:'new'}]` | `[{memo:'new'}]` |
| `inactiveValue: []`, `memo` declares `unsetOnInactive: false` | `[{memo:'hi'}]` | empty | empty |
| `inactiveValue: [{}]`, `memo` declares `unsetOnInactive: false` | `[{memo:'hi'}]` | `[{memo:'hi'}]` | the same |

An object in the same situations gives the same values, with `{}` in place of the array and an omitted property in place of a placeholder; the second row is the one an object cannot have, because its properties are not created by data.

## Writing a schema under these rules

- **Rows stay, some fields clear.** Put no departure setting on the array and `unsetOnInactive: true` on the fields to clear.
- **A fixed number of places.** Give the replacement the places without content: `[{}, {}]` for object members, `[null, null]` for scalars.
- **As many places as there were.** A replacement may be a function of the previous value: `inactiveValue: (previous) => previous.map(() => ({}))`.
- **Under a form-wide clear** (`unsetOnInactive` on the form) an array needs its own `unsetOnInactive: false` for its rows to survive; a member's field cannot hold its row.

## Rejected, with the reason

- **A field's own keep holding its row beyond the array's length.** Two owners of one length, and gaps (`[null, null, 'C']` from a replacement of `[]`). The intent stays expressible by the three ways above.
- **Installing a newly supplied member whole, its inactive fields included.** An object drops the portion of an inactive field in the same situation; a member would follow a second rule.
- **A replacement overriding a kept value at the same index.** Contradicts rule 3.
- **A replacement treated as a caller's write.** A write reaches an inactive field it names; a departure does not.

## Update when

A statement above changes, a new verb or a new way to install an array's own value is added, or the units that build conditions land (the paragraph on the state of this tree goes).
