---
'@winglet/react-utils': major
---

Breaking change for consumers who rely on structural equality for class instances or unreadable built-ins. `useSnapshot` and `useSnapshotReference` now use the updated `equals` from `@winglet/common-utils` by default. Class instances and unreadable built-ins compare by reference, and comparisons on cyclic graphs terminate.

Both hooks accept an optional third argument, `comparator`. Use it to keep snapshots stable when distinct instances should compare equal. For example, when a `Profile` instance is recreated with the same public data on each render, the default comparison now sees distinct references.

Before:

```tsx
const snapshot = useSnapshot(profile);
const reference = useSnapshotReference(profile);
```

After:

```tsx
import {
  type SnapshotComparator,
  useSnapshot,
  useSnapshotReference,
} from '@winglet/react-utils';

const sameProfile: SnapshotComparator<Profile> = (left, right) =>
  left.id === right.id && left.displayName === right.displayName;

const snapshot = useSnapshot(profile, undefined, sameProfile);
const reference = useSnapshotReference(profile, undefined, sameProfile);
```

Return `true` to keep the committed snapshot. If you supply `omit` as the second argument, your comparator receives those keys as a `Set` and decides how to apply them. Both arguments are captured together when the first comparison commits.
