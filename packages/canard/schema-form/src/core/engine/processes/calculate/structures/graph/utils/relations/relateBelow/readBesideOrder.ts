import type { Relation, RootStanding } from '../../../types/relation';

/**
 * Read in which order the blueprint collects two declarations of one rank (`Relation.besideOrder`), where the ones they extend
 * do not tell.
 * @param above - How the extended declarations stand to each other.
 * @param one - Where the first one stands below the one it extends, with the rank of the other one.
 * @param other - Where the second one stands.
 * @returns 0 while the two are still a reference and its target themselves: what lies below decides then.
 */
export function readBesideOrder(
  { referenceOrder }: Relation,
  one: Omit<RootStanding, 'root'>,
  other: Omit<RootStanding, 'root'>,
): number {
  if (referenceOrder) {
    const [step] = one.rank;
    if (step === undefined) return 0;
    return step ? referenceOrder : 0 - referenceOrder;
  }
  const level = one.depths.findIndex((depth, at) => depth !== other.depths[at]);
  const isLast = level === one.depths.length - 1;
  // Both lie below one declaration, whose list holds them as they were collected.
  return level < 0 || isLast ? 0 : Math.sign(one.position - other.position);
}
