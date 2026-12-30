import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { PropertyDeclaration } from '../../../../../structures/blueprint';
import { statesType } from '../declarations/recordAlternatives/statesType';
import { describesRoot } from './inferAllowedTypes/describesRoot';

/**
 * Tell whether a declaration gives its field an object or a list, by a type or by its structure. Literals beside such a
 * declaration tell no kind, because a node without children would drop its fields.
 * @param declaration - Any declaration of the field, also one that a condition chooses.
 * @returns False for a structure of the form itself, which needs a stated type (`describesRoot`).
 */
export const givesContainer = (declaration: PropertyDeclaration): boolean => {
  const { ownTypes, schemaPath } = declaration;
  const isContainer =
    ownTypes?.includes(SCHEMA_TYPE_OBJECT) ||
    ownTypes?.includes(SCHEMA_TYPE_ARRAY);
  return !!isContainer && (statesType(declaration) || !describesRoot(schemaPath));
};
