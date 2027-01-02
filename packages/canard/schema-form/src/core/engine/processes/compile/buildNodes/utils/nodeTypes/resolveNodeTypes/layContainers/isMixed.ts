import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../../../../../structures/blueprint';
import { statesType } from '../../../declarations/recordAlternatives/statesType';

/**
 * Tell whether a declaration names a container beside other types in one list. It gives one node, with a place for each of them
 * (`listNodeKinds`).
 * @param declaration - A contribution to a slot.
 * @returns False for a list that names null alone beside the container.
 */
export const isMixed = (declaration: PropertyDeclaration): boolean => {
  const mask = foldAllowedTypes(declaration.ownTypes);
  return (
    statesType(declaration) &&
    (mask & CONTAINER_KIND_MASK) !== 0 &&
    (mask & (mask - 1)) !== 0
  );
};
