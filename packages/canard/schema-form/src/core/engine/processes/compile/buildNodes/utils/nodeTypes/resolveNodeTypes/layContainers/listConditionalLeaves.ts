import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  SCALAR_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../../structures/blueprint';
import { statesType } from '../../../declarations/recordAlternatives/statesType';
import { appliesWithOneOf } from '../appliesWithOneOf';
import type { VariantGroup } from '../groupVariantTypes';
import type { SlotContainer } from '../listContainers';
import { readLeafTypes } from './listConditionalLeaves/readLeafTypes';

/** The declarations that ask for a node without children, by the kinds of that node. */
type AskingByKinds = Map<
  number,
  { allowedTypes: readonly SchemaTypeName[]; givers: PropertyDeclaration[] }
>;

/**
 * List the nodes without children that a slot needs beside those it has, so that its value has the input of what applies. A condition can
 * bring a type without children, and literals can apply without a declaration that gives a container.
 * @param declarations - Every contribution to the slot.
 * @param groups - The nodes that the slot has by the types of the declarations.
 * @param containers - The containers that the slot has a node for.
 * @returns A node for each set of such types that no node has yet, with all that applies beside them. None where a type that always applies
 *   decides the node, because one under a condition only narrows it.
 */
export function listConditionalLeaves(
  declarations: readonly PropertyDeclaration[],
  groups: readonly VariantGroup[],
  containers: readonly SlotContainer[],
): VariantGroup[] {
  /** Tell whether a declaration applies whenever the slot is there. */
  const appliesAlways = (one: PropertyDeclaration): boolean =>
    one.context === DECLARATION_CONTEXT_CONJUNCTION &&
    declarations.every((each) => appliesWithOneOf(each, [one]));
  const asking: AskingByKinds = new Map();
  for (const each of declarations) {
    const allowedTypes = readLeafTypes(each, containers.length > 0);
    const scalars = foldAllowedTypes(allowedTypes) & SCALAR_KIND_MASK;
    if (
      !allowedTypes ||
      scalars === 0 ||
      groups.some(
        (group) =>
          (foldAllowedTypes(group.allowedTypes) & SCALAR_KIND_MASK) === scalars,
      )
    )
      continue;
    const known = asking.get(scalars);
    asking.set(scalars, {
      allowedTypes: unionAllowedTypes([known?.allowedTypes ?? [], allowedTypes]),
      givers: [...(known?.givers ?? []), each],
    });
  }
  // What always applies is asked last, because each answer goes over every way to every declaration.
  if (
    asking.size === 0 ||
    declarations.some((each) => statesType(each) && appliesAlways(each))
  )
    return [];
  const hasUnconditionalContainer = containers.some(({ givers }) =>
    givers.some(appliesAlways),
  );
  return [...asking.values()].flatMap(({ allowedTypes, givers }) => {
    // Literals ask for a node only where they can apply without a container.
    const asked = hasUnconditionalContainer ? givers.filter(statesType) : givers;
    if (asked.length === 0) return [];
    return {
      allowedTypes: hasUnconditionalContainer
        ? unionAllowedTypes(asked.map(({ ownTypes }) => ownTypes ?? []))
        : allowedTypes,
      declarations: declarations.filter(
        (each) =>
          !statesType(each) ||
          (foldAllowedTypes(each.ownTypes) & SCALAR_KIND_MASK) !== 0,
      ),
      givers: asked.map(({ fragmentId }) => fragmentId),
    };
  });
}
