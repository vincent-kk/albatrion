import {
  CONTAINER_KIND_MASK,
  SCALAR_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../../../../../structures/blueprint';
import { statesType } from '../../../declarations/recordAlternatives/statesType';
import type { VariantGroup } from '../groupVariantTypes';

/**
 * Find the declarations of a slot that stand in a node without children alone. Where the slot has no such node, they stand in every
 * container, whose children their type hides.
 * @param declarations - Every contribution to the slot.
 * @param groups - The nodes by the types of the declarations; one can mix a container with other types.
 * @returns What no node with a container holds, and of a mixed node what gives it a type without children.
 */
export function findOutsiders(
  declarations: readonly PropertyDeclaration[],
  groups: readonly VariantGroup[],
): ReadonlySet<PropertyDeclaration> {
  const holding = groups.filter(
    ({ allowedTypes }) => (foldAllowedTypes(allowedTypes) & CONTAINER_KIND_MASK) !== 0,
  );
  const isMixed = holding.some(
    ({ allowedTypes }) => (foldAllowedTypes(allowedTypes) & SCALAR_KIND_MASK) !== 0,
  );
  const inside = new Set(holding.flatMap((group) => group.declarations));
  return new Set(
    declarations.filter((each) => {
      if (holding.length > 0 && !inside.has(each)) return true;
      const own = each.ownTypes ? foldAllowedTypes(each.ownTypes) : 0;
      if (own === 0 || (own & CONTAINER_KIND_MASK) !== 0) return false;
      return (
        holding.length === 0 ||
        // Literals restrict nothing, so what they imply stands beside the container as well.
        (isMixed && statesType(each) && (own & SCALAR_KIND_MASK) !== 0)
      );
    }),
  );
}
