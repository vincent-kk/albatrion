/**
 * Cut off a recomputation whose result equals the kept one, so consumers keep seeing the kept object.
 * @param kept - Result returned before; absent when nothing is kept
 * @param computed - Result just recomputed from the current reads
 * @param equal - Equality of a kept and a computed result; called only when a result is kept
 * @returns `kept` when it exists and `equal(kept, computed)` holds, otherwise `computed`
 */
export const keepEqualResult = <Result>(
  kept: Result | undefined,
  computed: Result,
  equal: (kept: Result, computed: Result) => boolean,
): Result => (kept !== undefined && equal(kept, computed) ? kept : computed);
