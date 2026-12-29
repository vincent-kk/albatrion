import type { RelatedPair, Relation } from '../../types/relation';
import { findPair } from './listRelations/findPair';
import { reverseRelation } from './reverseRelation';

/** Declarations that extend the same one, or none. */
const BESIDE: Relation = {
  authoredOrder: 0,
  settingOrder: 0,
  referenceOrder: 0,
  besideOrder: 0,
};
const BEFORE: Relation = { ...BESIDE, authoredOrder: -1, settingOrder: -1 };
const IN_ORDER = [{ relation: BEFORE }] as const;
const IN_REVERSE = [{ relation: reverseRelation(BEFORE) }] as const;
const SAME = [{ relation: BESIDE }] as const;

/**
 * List how two declarations at the root of a template can stand to each other.
 * @param pairs - Those that do not simply stand in their order, each with the lower index left, by left and right index.
 * @param one - Index of the first one.
 * @param other - Index of the second one. The same one stands beside itself.
 * @returns At least one relation; the last one holds while no other does.
 */
export function listRelations<Possible extends { readonly relation: Relation }>(
  pairs: readonly RelatedPair<Possible>[],
  one: number,
  other: number,
): readonly (Possible | { readonly relation: Relation })[] {
  if (one === other) return SAME;
  const isInOrder = one < other;
  const pair = findPair(pairs, Math.min(one, other), Math.max(one, other));
  if (!pair) return isInOrder ? IN_ORDER : IN_REVERSE;
  return isInOrder
    ? pair.relations
    : pair.relations.map((possible) => ({
        ...possible,
        relation: reverseRelation(possible.relation),
      }));
}
