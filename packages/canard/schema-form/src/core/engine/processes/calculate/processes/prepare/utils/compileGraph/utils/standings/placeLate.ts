import type { PlacedStanding } from '../../../../../../structures/graph/types/relation';

/**
 * Give where a declaration stands without finding it out before somebody reads it. Only what lies below the declaration, or a
 * template around it that is bound, asks for the place, and most fields have neither.
 * @param read - Finds where the declaration stands; it is asked once, and its answer must not depend on when.
 * @returns The standing.
 */
export function placeLate(read: () => PlacedStanding): PlacedStanding {
  let found: PlacedStanding | undefined;
  const get = (): PlacedStanding => (found ??= read());
  return {
    get first() {
      return get().first;
    },
    get last() {
      return get().last;
    },
    get isSeveral() {
      return get().isSeveral;
    },
  };
}
