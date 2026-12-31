import { DECLARATION_CONTEXT_CONJUNCTION } from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  CONTAINER_KIND_MASK,
  SCALAR_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../../../structures/blueprint';
import { statesType } from '../../../declarations/recordAlternatives/statesType';
import { inferLiteralTypes } from '../../inferLiteralTypes';
import { appliesWithOneOf } from '../appliesWithOneOf';
import type { VariantGroup } from '../groupVariantTypes';
import type { SlotContainer } from '../listContainers';

/** The declarations that ask for a node without children, by the kinds of that node. */
type AskingByKinds = Map<
  number,
  { allowed: readonly SchemaTypeName[]; givers: PropertyDeclaration[] }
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
  if (declarations.some((each) => statesType(each) && appliesAlways(each)))
    return [];
  const canLackContainer =
    containers.length > 0 &&
    !containers.some(({ givers }) => givers.some(appliesAlways));
  const asking: AskingByKinds = new Map();
  for (const each of declarations) {
    const allowed = statesType(each)
      ? each.gates.length > 0
        ? each.ownTypes
        : undefined
      : canLackContainer
        ? inferLiteralTypes([each], each.schemaPath)
        : undefined;
    const kinds = foldAllowedTypes(allowed);
    const scalars = kinds & SCALAR_KIND_MASK;
    if (
      !allowed ||
      (kinds & CONTAINER_KIND_MASK) !== 0 ||
      scalars === 0 ||
      groups.some(
        (group) =>
          (foldAllowedTypes(group.allowed) & SCALAR_KIND_MASK) === scalars,
      )
    )
      continue;
    const known = asking.get(scalars);
    asking.set(scalars, {
      allowed: unionAllowedTypes([known?.allowed ?? [], allowed]),
      givers: [...(known?.givers ?? []), each],
    });
  }
  return [...asking.values()].map(({ allowed, givers }) => ({
    allowed,
    declarations: declarations.filter(
      (each) =>
        !statesType(each) ||
        (foldAllowedTypes(each.ownTypes) & SCALAR_KIND_MASK) !== 0,
    ),
    givers: givers.map(({ fragmentId }) => fragmentId),
  }));
}
