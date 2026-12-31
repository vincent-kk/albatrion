import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';

/**
 * Tell whether a declaration gives its field an object or a list, by a type or by its structure. Where the field can have it,
 * literals tell no kind (`canHaveContainer`), because a node without children would drop the fields.
 * @param declaration - Any declaration of the field, also one that a condition chooses.
 */
export const givesContainer = ({ ownTypes }: PropertyDeclaration): boolean =>
  ownTypes !== undefined && (foldAllowedTypes(ownTypes) & CONTAINER_KIND_MASK) !== 0;
