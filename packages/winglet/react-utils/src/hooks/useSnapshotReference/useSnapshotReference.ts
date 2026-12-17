import { useRef } from 'react';

import { type SnapshotComparator, useSnapshotValue } from '../useSnapshotValue';

/**
 * Creates a stable ref whose `current` holds the last committed snapshot.
 *
 * The ref object itself is referentially stable for the component's entire lifetime,
 * so it can sit in a dependency array without ever invalidating it. `current` is
 * replaced when an input that compares unequal commits. The default comparator
 * is `equals` from `@winglet/common-utils`.
 *
 * ### When to Use vs useSnapshot
 * - **useSnapshotReference**: a stable ref for imperative access — timers, event
 *   handlers, cleanup functions — and for callbacks that must not be recreated
 * - **useSnapshot**: direct value access; the common case
 *
 * ### Comparison Cost
 * An input that is already the committed snapshot bypasses the comparison.
 *
 * @remarks Snapshot and comparison caches publish only at commit. Suspended render
 * attempts cannot change imperative readers or the next committed comparison.
 * The first committed comparison captures `omit` and `comparator` together.
 * Later arguments are ignored. Keep the comparator pure and its captured
 * values stable. Leave any supplied `Set` unchanged.
 *
 * @example
 * ```tsx
 * // A callback that never changes identity yet always sees current data
 * const dataRef = useSnapshotReference(complexData);
 * const process = useCallback(() => transform(dataRef.current), [dataRef]);
 * ```
 *
 * @example
 * ```tsx
 * // Exclude volatile fields so they do not count as content changes
 * const messageRef = useSnapshotReference(message, ['timestamp', 'sequenceNumber']);
 * ```
 *
 * @typeParam Input - The type of the object to track (may be `undefined`)
 * @param input - The object to track with deep comparison
 * @param omit - Keys passed to the comparator as a Set. The default comparator excludes them.
 * @param comparator - Pure function returning true to retain the previous snapshot. A custom comparator decides how to apply the supplied keys.
 * @returns A stable ref that publishes changed snapshots during commit.
 *
 * @see useSnapshot - Direct value access without the ref wrapper
 * @see useReference - An always-current ref with no comparison
 */
export const useSnapshotReference = <Input extends object | undefined>(
  input: Input,
  omit?: Set<keyof Input> | Array<keyof Input>,
  comparator?: SnapshotComparator<Input>,
) => {
  const snapshotRef = useRef(input);
  useSnapshotValue(snapshotRef, input, omit, comparator);
  return snapshotRef;
};
