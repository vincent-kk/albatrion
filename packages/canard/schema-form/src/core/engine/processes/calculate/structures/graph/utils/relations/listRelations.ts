import type { RelatedPair, Relation } from '../../types/relation';
import { reverseRelation } from './reverseRelation';

/** Declarations that extend the same one, or none. */
const BESIDE: Relation = {
  authoredOrder: 0,
  settingOrder: 0,
  referenceOrder: 0,
};
const BEFORE: Relation = { ...BESIDE, authoredOrder: -1, settingOrder: -1 };
const AFTER = reverseRelation(BEFORE);

/**
 * List how two declarations at the root of a template can stand to each other.
 * @param pairs - Those that do not simply stand in their order.
 * @param one - Index of the first one.
 * @param other - Index of the second one. The same one stands beside itself.
 * @returns At least one relation; the last one holds while no other does.
 */
export function listRelations<Possible extends { readonly relation: Relation }>(
  pairs: readonly RelatedPair<Possible>[],
  one: number,
  other: number,
): readonly (Possible | { readonly relation: Relation })[] {
  if (one === other) return [{ relation: BESIDE }];
  for (const { left, right, relations } of pairs) {
    if (left === one && right === other) return relations;
    if (left === other && right === one)
      return relations.map((possible) => ({
        ...possible,
        relation: reverseRelation(possible.relation),
      }));
  }
  return [{ relation: one < other ? BEFORE : AFTER }];
}
