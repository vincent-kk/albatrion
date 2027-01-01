import type { ReadInput } from '../../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../../types/buildScope';
import { readExpressionReads } from '../readExpressionReads';

/**
 * Read an authored watch list; every contribution that states it shares the result, as with an expression.
 * @param scope - The build's caches.
 * @param watch - The authored list.
 * @returns One read per path, in the same order.
 */
export function readWatchList(
  { watchLists }: BuildScope,
  watch: readonly unknown[],
): readonly ReadInput[] {
  const held = watchLists.get(watch);
  if (held) return held;
  const reads = Object.freeze(readExpressionReads(watch.map(String)));
  watchLists.set(watch, reads);
  return reads;
}
