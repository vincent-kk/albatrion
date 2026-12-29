import { EVIDENCE_KEY_OWN_TYPES } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { statesType } from '../recordAlternatives/statesType';

/**
 * Take from a declaration the kinds that its structure or its literals imply where the field has none of them, because a type
 * that always applies says another kind. The declaration then decides no node, for the blueprint and for the engine alike.
 * @param declaration - A fresh declaration; loses its kinds (`PropertyDeclaration.ownTypes`).
 * @param allowed - The types of the field.
 */
export function dropExcludedKinds(
  declaration: PropertyDeclaration,
  allowed: readonly SchemaTypeName[],
): void {
  const { ownTypes } = declaration;
  if (ownTypes === undefined || statesType(declaration)) return;
  if ((foldAllowedTypes(ownTypes) & foldAllowedTypes(allowed)) !== 0) return;
  Reflect.deleteProperty(declaration, EVIDENCE_KEY_OWN_TYPES);
}
