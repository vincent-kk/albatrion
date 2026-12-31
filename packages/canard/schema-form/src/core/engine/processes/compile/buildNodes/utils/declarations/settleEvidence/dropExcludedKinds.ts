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
import { copyWithoutKinds } from './copyWithoutKinds';

/** Annotates the lazily created map; an argument-less `new Map()` would be `Map<any, any>`. */
type KindsByDeclaration = Map<PropertyDeclaration, number>;

/** The types and the declarations of one node of a slot. */
interface KindGroup {
  /** The types the node takes. */
  readonly allowedTypes: readonly SchemaTypeName[];
  /** Those that apply to a value of these types. */
  readonly declarations: readonly PropertyDeclaration[];
}

/**
 * Take from the declarations the kinds that their structure or their literals imply where no node they belong to has one of
 * them, because a type that always applies with them says another kind, and the kinds of literals where the slot has an object
 * or a list. A declaration left without kinds decides no node, for the blueprint and for the engine alike. One whose object or
 * list is taken says with its literals, if it has any, what it would say without the structure.
 * @param groups - The types and the declarations of each node of the slot. Those that no node leaves their kinds lose them
 *   (`PropertyDeclaration.ownTypes`).
 * @returns The groups. A declaration that several ways bring can belong to nodes of which only some have what its structure implies:
 *   the others get a copy without it, as each way has a declaration of its own where the form is written out.
 */
export function dropExcludedKinds<Group extends KindGroup>(
  groups: readonly Group[],
): readonly Group[] {
  let implying: KindsByDeclaration | undefined;
  let slotMask = 0;
  for (const { allowedTypes, declarations } of groups) {
    const mask = foldAllowedTypes(allowedTypes);
    slotMask |= mask;
    for (const declaration of declarations)
      if (declaration.ownTypes !== undefined && !statesType(declaration))
        (implying ??= new Map()).set(declaration, (implying.get(declaration) ?? 0) | mask);
  }
  if (!implying) return groups;
  const hasContainer = (slotMask & CONTAINER_KIND_MASK) !== 0;
  for (const [declaration, mask] of implying) {
    const { ownTypes, schemaPath } = declaration;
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
  return groups.length === 1 ? groups : groups.map(leaveImplied);
}

/** Copy the declarations of a node whose structure implies what the node does not have. */
const leaveImplied = <Group extends KindGroup>(group: Group): Group => {
  const mask = foldAllowedTypes(group.allowedTypes);
  const isLeft = (each: PropertyDeclaration) =>
    each.ownTypes !== undefined && !statesType(each) && (foldAllowedTypes(each.ownTypes) & mask) === 0;
  return group.declarations.some(isLeft)
    ? { ...group, declarations: group.declarations.map((each) => (isLeft(each) ? copyWithoutKinds(each) : each)) }
    : group;
};
