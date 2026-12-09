import { comparePosition } from '../../../utils/order/comparePosition';

/**
 * Merge one list of the view in rank order: what the preceding view holds for kept results, and
 * what the reached results contribute, given by their ranks in rank order. A held entry whose
 * result is not kept is dropped.
 * @param held - The preceding view's entries, in rank order
 * @param readKept - The rank of the kept result an entry belongs to, or undefined when the entry is dropped
 * @param reachedRanks - The ranks of the reached results' contributions, in rank order
 * @param emit - Receives each kept entry, and the index of each reached contribution
 */
export function mergeInRankOrder<Held>(
  held: Iterable<Held>,
  readKept: (entry: Held) => readonly number[] | undefined,
  reachedRanks: readonly (readonly number[])[],
  emit: {
    readonly held: (entry: Held) => void;
    readonly reached: (index: number) => void;
  },
): void {
  let next = 0;
  for (const entry of held) {
    const rank = readKept(entry);
    if (!rank) continue;
    for (; next < reachedRanks.length && comparePosition(reachedRanks[next], rank) < 0; next++)
      emit.reached(next);
    emit.held(entry);
  }
  for (; next < reachedRanks.length; next++) emit.reached(next);
}
