import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../../../structures/contract/types/graphInput';
import { KIND_BITS } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';
import type { StandingNode } from './findStandingNode';

/** The node that stays while types conflict, with the declaration that gives it. */
interface KeptNode extends StandingNode {
  /** The declaration that states the type. */
  readonly contribution: ContributionInput;
}

/**
 * Find the node that a field keeps while the types that apply share no value: that of the first declaration that states a type and has a
 * node. A type that always applies can hide every type of a declaration, which then has none. The place for exactly the types it states goes
 * first, because the field has that one without the conflict too.
 * @param typing - The declarations that can give the field a type, in the order in which they narrow it.
 * @param candidates - Every node of the address.
 * @param hasPlace - Tells whether the address has a place for these kinds.
 * @returns Undefined where no such declaration has a node.
 */
export function findKeptPlace(
  typing: readonly ContributionInput[],
  candidates: readonly EdgeInput[],
  hasPlace: (kinds: readonly Kind[]) => boolean,
): KeptNode | undefined {
  for (const contribution of typing) {
    if (!contribution.kinds?.explicit) continue;
    const { names } = contribution.kinds;
    const holders = candidates.filter(({ contributions }) =>
      contributions.some(({ id }) => id === contribution.id),
    );
    const givers = holders.filter(({ shape }) => sharesType(shape.kinds, names));
    // The one node of the form itself names only some of its places.
    const exact = givers[0] ?? holders[0];
    if (exact && hasPlace(names)) return { edge: exact, kinds: names, contribution };
    for (const edge of givers) {
      const kinds = listNodeKinds(edge.shape.kinds).find(
        (place) => sharesType(place, names) && hasPlace(place),
      );
      if (kinds) return { edge, kinds, contribution };
    }
  }
  return undefined;
}

/** Tell whether two lists have a kind in common. Null belongs to every place, so it counts only where a list has nothing else. */
const sharesType = (left: readonly Kind[], right: readonly Kind[]): boolean =>
  (readMask(left) & readMask(right)) !== 0;

/** Fold kinds into a bit set, without null beside others. */
const readMask = (kinds: readonly Kind[]): number =>
  kinds.reduce(
    (mask, kind) =>
      kind === SCHEMA_TYPE_NULL && kinds.length > 1 ? mask : mask | KIND_BITS[kind],
    0,
  );
