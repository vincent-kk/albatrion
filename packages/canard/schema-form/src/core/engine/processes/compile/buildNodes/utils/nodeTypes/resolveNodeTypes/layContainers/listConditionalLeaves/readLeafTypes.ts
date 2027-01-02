import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../../../structures/blueprint';
import { statesType } from '../../../../declarations/recordAlternatives/statesType';
import { inferLiteralTypes } from '../../../inferLiteralTypes';

/**
 * Read the types without children that a declaration brings to a slot at times: those it states under a condition, or those that its
 * literals imply.
 * @param declaration - A contribution to the slot.
 * @param readsLiterals - Whether the slot has a container, without which its literals have their node already.
 * @returns Nothing for a declaration that names a container.
 */
export function readLeafTypes(
  declaration: PropertyDeclaration,
  readsLiterals: boolean,
): readonly SchemaTypeName[] | undefined {
  const { gates, ownTypes, schemaPath } = declaration;
  const allowed = statesType(declaration)
    ? gates.length > 0
      ? ownTypes
      : undefined
    : readsLiterals
      ? inferLiteralTypes([declaration], schemaPath)
      : undefined;
  return (foldAllowedTypes(allowed) & CONTAINER_KIND_MASK) === 0
    ? allowed
    : undefined;
}
