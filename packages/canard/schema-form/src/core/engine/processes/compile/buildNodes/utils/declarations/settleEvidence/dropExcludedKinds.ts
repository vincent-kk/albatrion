import { EVIDENCE_KEY_OWN_TYPES } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { foldAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../structures/blueprint';
import { givesContainer } from '../../nodeTypes/givesContainer';
import { inferStructureTypes } from '../../nodeTypes/inferStructureTypes';
import { statesType } from '../recordAlternatives/statesType';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type KindsByDeclaration = Map<PropertyDeclaration, number>;

/**
 * Take from the declarations the kinds that their structure or their literals imply where no node they belong to has one of
 * them, because a type that always applies with them says another kind, and the kinds of literals beside an object or a list
 * (`givesContainer`). Such a declaration then decides no node, for the blueprint and for the engine alike.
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
  for (const { allowed, declarations } of groups) {
    const mask = foldAllowedTypes(allowed);
    for (const declaration of declarations)
      kinds.set(declaration, (kinds.get(declaration) ?? 0) | mask);
  }
  const hasContainer = [...kinds.keys()].some(givesContainer);
  for (const [declaration, mask] of kinds) {
    const { ownTypes, schema, schemaPath } = declaration;
    if (ownTypes === undefined || statesType(declaration)) continue;
    const isHidden = hasContainer && !inferStructureTypes(schema);
    if (!isHidden && (foldAllowedTypes(ownTypes) & mask) !== 0) continue;
    const isDropped = Reflect.deleteProperty(declaration, EVIDENCE_KEY_OWN_TYPES);
    if (!isDropped && process.env.NODE_ENV !== 'production')
      throw new Error(`internal: ${schemaPath} is published before its kinds are settled`);
  }
}
