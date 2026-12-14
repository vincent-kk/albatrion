---
'@winglet/common-utils': major
---

Breaking: `equals` and `stableEquals` now compare class instances, unsupported built-ins, and objects with spoofed built-in tags by reference.

Project instances onto the data you want to compare. For example, code that previously compared two account instances directly can compare their IDs:

```ts
// Before
const sameAccount = equals(previous, next);

// After
const sameAccount = equals({ id: previous.id }, { id: next.id });
```

`equals` now terminates on cyclic graphs by treating a repeated pair as equal. Replace any cycle handling that relies on a thrown `RangeError` with an explicit cycle check if cycles are invalid for your application. Error comparison now observes own `cause` and aggregate `errors` even when they are hidden. Pass those keys in the existing omit argument if your comparison should ignore them.

- `hasBuiltinSlots` checks whether a tag identifies supported built-in state on an object.
- `isSameValueZero` compares values with the equality used by Map keys and Set members.
- `getOwnProperty` reads own properties, including accessors, without falling back to inherited values.
- `Heap` orders entries with a comparator and provides `push`, `pop`, `peek`, `size`, `isEmpty`, `toArray`, and `clear`. Pass an iterable to the constructor to initialize it in linear time. `toArray` returns a shallow copy in heap order.
- `RankedIndexHeap` queues numeric indices by an external rank table. Lower ranks come first. You can extend the table while keeping the ranks of queued indices unchanged.
- `removeUndefined` accepts `arrays: 'compact' | 'preserve' | 'retain'` and `objectPrototype: 'preserve' | 'ordinary'`. The defaults remain array compaction and preservation of null prototypes.
