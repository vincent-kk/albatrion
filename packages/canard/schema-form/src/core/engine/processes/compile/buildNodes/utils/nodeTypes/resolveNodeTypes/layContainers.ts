import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  CONTAINER_KIND_MASK,
  SCALAR_KIND_MASK,
  TYPE_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import type { VariantGroup } from './groupVariantTypes';
import { holdsBothContainers } from './holdsBothContainers';
import { createContainerNodes } from './layContainers/createContainerNodes';
import { isMixed } from './layContainers/isMixed';
import { joinByContainer } from './layContainers/joinByContainer';
import { listConditionalLeaves } from './layContainers/listConditionalLeaves';
import { listContainers } from './listContainers';

/**
 * Give a slot one node for each of its containers (`listContainers`), in the place of the nodes that hold them by the types of the
 * declarations alone. The nodes without children stay as they are, in the same order, so what shows while nothing chooses does not change:
 * a container that a type hides at first stands behind them.
 * @param context - Keeps what each open alternative was found to ask.
 * @param declarations - Every contribution to the slot.
 * @param groups - The nodes by the types of the declarations; one can mix a container with other types.
 * @returns A node of a container has the declarations that write or give it and those that tell neither container. The same groups where
 *   the slot has one container at most and nothing beside it.
 */
export function layContainers(
  context: AnalysisContext,
  declarations: readonly PropertyDeclaration[],
  groups: VariantGroup[],
): VariantGroup[] {
  const containers = listContainers(context, declarations);
  const leaves = listConditionalLeaves(declarations, groups, containers);
  if (containers.length === 0)
    return [...dropHiddenContainer(groups, SCHEMA_TYPE_OBJECT), ...leaves];
  if (
    containers.length === 1 &&
    groups.length === 1 &&
    leaves.length === 0 &&
    (foldAllowedTypes(groups[0].allowed) & SCALAR_KIND_MASK) === 0
  )
    return dropHiddenContainer(groups, containers[0].type);
  if (declarations.some(isMixed)) {
    const joined = joinByContainer(declarations, groups, containers);
    const missing = containers.filter(({ type }) => !joined.some(({ allowed }) => allowed.includes(type)));
    return leaveSoleGiver([...joined, ...createContainerNodes(declarations, joined, containers, missing)]);
  }
  const telling = new Set(containers.flatMap(({ givers }) => givers));
  const nodes = createContainerNodes(declarations, groups, containers, containers);
  const laid = groups.flatMap((group) => {
    const kinds = foldAllowedTypes(group.allowed);
    if ((kinds & CONTAINER_KIND_MASK) === 0) return [group];
    const rest = {
      ...group,
      allowed: group.allowed.filter((type) => (TYPE_MASK[type] & CONTAINER_KIND_MASK) === 0),
      declarations: group.declarations.filter((each) => !telling.has(each) || holdsScalar(each)),
    };
    return [
      ...nodes.filter((_, index) => group.allowed.includes(containers[index].type)),
      ...((kinds & SCALAR_KIND_MASK) !== 0 ? [rest] : []),
    ];
  });
  return [...new Set([...laid, ...nodes, ...leaves])];
}

/** Tell whether a declaration takes a value without children besides null. */
const holdsScalar = ({ ownTypes }: PropertyDeclaration): boolean =>
  (foldAllowedTypes(ownTypes) & SCALAR_KIND_MASK) !== 0;

/** The only node of a slot needs nobody to give it its kinds. */
const leaveSoleGiver = (nodes: VariantGroup[]): VariantGroup[] =>
  nodes.length > 1
    ? nodes
    : nodes.map(({ allowed, declarations }) => ({ allowed, declarations }));

/** Leave a node that would be an object and a list the one of them that it can show; the object stands for neither. */
const dropHiddenContainer = (
  groups: VariantGroup[],
  shown: ContainerKind,
): VariantGroup[] => {
  const hidden = shown === SCHEMA_TYPE_OBJECT ? SCHEMA_TYPE_ARRAY : SCHEMA_TYPE_OBJECT;
  return groups.some(holdsBothContainers)
    ? groups.map((group) => ({
        ...group,
        allowed: group.allowed.filter((type) => type !== hidden),
      }))
    : groups;
};
