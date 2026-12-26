import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import {
  KIND_BITS,
  K_ARRAY,
  K_OBJECT,
} from '../../../../../structures/contract/utils/kinds/kindBits';
import {
  ARRAY,
  OBJECT,
} from '../../../../../structures/graph/constants/occurrenceKinds';

/** The container that starts a field allowing that one kind. */
const CONTAINER_KINDS: Readonly<Partial<Record<number, number>>> = {
  [K_OBJECT]: OBJECT,
  [K_ARRAY]: ARRAY,
};

/**
 * Read which empty container an item inserted without a value starts as. Only authored types count: the kinds every
 * applied declaration allows must be exactly `object` or exactly `array`, and a declaration without a type allows
 * every kind.
 * @param facets - The declarations applied to the item, in total order.
 * @returns `OBJECT` or `ARRAY`, or undefined when the item starts vacant.
 */
export function readEmptyStart(
  facets: readonly ContributionInput[],
): number | undefined {
  let allowed: number | undefined;
  for (const { kinds } of facets) {
    if (!kinds?.explicit) continue;
    let mask = 0;
    for (const kind of kinds.names) mask |= KIND_BITS[kind];
    allowed = allowed === undefined ? mask : allowed & mask;
  }
  return allowed === undefined ? undefined : CONTAINER_KINDS[allowed];
}
