/**
 * Decides whether to reuse a committed snapshot. Keep the comparison pure and
 * its behavior stable after the first committed comparison.
 * @param left - The last committed snapshot.
 * @param right - The current render's input.
 * @param omit - The keys supplied by the caller, if any. The comparator decides
 * which keys to exclude and must leave the set unchanged.
 * @returns `true` to reuse the committed snapshot or `false` to use the input.
 */
export type SnapshotComparator<Input extends object | undefined> = (
  left: Input,
  right: Input,
  omit?: Set<keyof Input>,
) => boolean;

/** The two settings captured together when the first comparison commits. */
export type SnapshotComparison<Input extends object | undefined> = {
  /** Caller-supplied keys, normalized from an array when necessary. */
  omit: Set<keyof Input> | undefined;
  /** Equality test reused for the lifetime of the hook instance. */
  comparator: SnapshotComparator<Input>;
};
