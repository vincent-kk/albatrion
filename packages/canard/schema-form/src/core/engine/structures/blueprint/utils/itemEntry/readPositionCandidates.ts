import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { BlueprintNode } from '../../types/node';

/**
 * Read the templates an array offers at a position.
 * @param template - The array template, with its children filled.
 * @param index - The position, not below 0.
 * @returns The candidates in authored order: those of the tuple inside it, else those of the repeated item. None for a place of the tuple
 *   without a schema, which the repeated item does not cover.
 */
export function readPositionCandidates(
  { prefixItems, prefixItemCandidates, item, itemCandidates }: BlueprintNode,
  index: number,
): readonly BlueprintNode[] {
  const isInTuple = prefixItems !== undefined && index < prefixItems.length;
  const candidates = isInTuple ? prefixItemCandidates?.[index] : itemCandidates;
  const first = isInTuple ? prefixItems[index] : item;
  return candidates ?? (first ? [first] : EMPTY_ARRAY);
}
