import type { Optional } from '@aileron/declare';

import { intersectAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import type { KindReader } from './createKindReader';

/**
 * Leave of the types of a slot those that a declaration in an open branch states as well. Nothing chooses among such branches, so all of
 * them apply at the same time. What the branch only implies restricts nothing (`KindReader.isImplied`). A tag that is lifted from its
 * branches (`isAdmissionOnly`) has the types of all of them, so it only has to share one.
 * @param allowed - The types so far; undefined for any value.
 * @param branch - A declaration that applies without a condition.
 * @param evidence - The kind reader of the slot.
 * @returns The types that are left, none where the two exclude each other; undefined while nothing states any.
 */
export function narrowToBranch(
  allowed: Optional<readonly SchemaTypeName[]>,
  branch: PropertyDeclaration,
  { readKinds, isImplied }: Pick<KindReader, 'readKinds' | 'isImplied'>,
): Optional<readonly SchemaTypeName[]> {
  if (isImplied(branch)) return allowed;
  const shared = intersectAllowedTypes(allowed, readKinds(branch));
  return branch.isAdmissionOnly && shared?.length ? allowed : shared;
}
