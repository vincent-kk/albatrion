import { EVIDENCE_KEY_OWN_TYPES } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { inferLiteralTypes } from '../../nodeTypes/inferLiteralTypes';
import { statesType } from '../recordAlternatives/statesType';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type KindsByDeclaration = Map<PropertyDeclaration, number>;

/**
 * Take from the declarations the kinds that their structure or their literals imply where no node they belong to has one of
 * them, because a type that always applies with them says another kind, and the kinds of literals where the slot has an object
 * or a list. A declaration left without kinds decides no node, for the blueprint and for the engine alike. One whose object or
 * list is taken says with its literals, if it has any, what it would say without the structure.
 * @param groups - The types and the declarations of each node of the slot. A declaration several nodes share keeps what one of
 *   them has; the others lose their kinds (`PropertyDeclaration.ownTypes`).
 */
export function dropExcludedKinds(
  groups: readonly {
    readonly allowed: readonly SchemaTypeName[];
    readonly declarations: readonly PropertyDeclaration[];
  }[],
): void {
  const kinds: KindsByDeclaration = new Map();
  let slotMask = 0;
  for (const { allowed, declarations } of groups) {
    const mask = foldAllowedTypes(allowed);
    slotMask |= mask;
    for (const declaration of declarations)
      kinds.set(declaration, (kinds.get(declaration) ?? 0) | mask);
  }
  const hasContainer = (slotMask & CONTAINER_KIND_MASK) !== 0;
  for (const [declaration, mask] of kinds) {
    const { ownTypes, schemaPath } = declaration;
    if (ownTypes === undefined || statesType(declaration)) continue;
    const implied = foldAllowedTypes(ownTypes);
    const isLiteral = (implied & CONTAINER_KIND_MASK) === 0;
    if ((implied & mask) !== 0 && !(isLiteral && hasContainer)) continue;
    const literal = hasContainer
      ? undefined
      : inferLiteralTypes([declaration], schemaPath);
    const isSettled =
      literal && (foldAllowedTypes(literal) & mask) !== 0
        ? Reflect.defineProperty(declaration, EVIDENCE_KEY_OWN_TYPES, {
            value: Object.freeze(literal),
            configurable: true,
          })
        : Reflect.deleteProperty(declaration, EVIDENCE_KEY_OWN_TYPES);
    if (!isSettled && process.env.NODE_ENV !== 'production')
      throw new Error(`internal: ${schemaPath} is published before its kinds are settled`);
  }
}
