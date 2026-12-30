import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import { statesType } from '../declarations/recordAlternatives/statesType';
import { describesRoot } from './inferAllowedTypes/describesRoot';

/**
 * Tell whether a declaration gives its field an object or a list, by a type or by its structure. Where the field can have it,
 * literals tell no kind (`canHaveContainer`), because a node without children would drop the fields.
 * @param declaration - Any declaration of the field, also one that a condition chooses.
 * @returns False for a structure of the form itself, which needs a stated type (`describesRoot`).
 */
export const givesContainer = (declaration: PropertyDeclaration): boolean => {
  const { ownTypes, schemaPath } = declaration;
  if (!ownTypes || !(foldAllowedTypes(ownTypes) & CONTAINER_KIND_MASK)) return false;
  return statesType(declaration) || !describesRoot(schemaPath);
};
