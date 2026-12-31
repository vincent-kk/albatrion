import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  CONTAINER_KIND_MASK,
  SCALAR_KIND_MASK,
  TYPE_MASK,
  foldAllowedTypes,
} from '../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type {
  ContainerKind,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { statesType } from '../../declarations/recordAlternatives/statesType';
import type { VariantGroup } from './groupVariantTypes';
import { holdsBothContainers } from './holdsBothContainers';
import { findOutsiders } from './layContainers/findOutsiders';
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
  // One type list that names a leaf and a container is one union node, which the compiler refuses by name (`readKindBits`).
  if (declarations.some(isMixed)) return groups;
  const outsiders = findOutsiders(declarations, groups);
  const telling = new Set(containers.flatMap(({ givers }) => givers));
  const placed = containers.map(
    ({ type }) =>
      new Set(groups.flatMap(({ allowed, declarations: held }) => (allowed.includes(type) ? held : []))),
  );
  const nodes = containers.map(({ type, givers }, index): VariantGroup => {
    const holding = groups.filter(({ allowed }) => allowed.includes(type));
    const typed = holding.length > 0
      ? holding.map(({ allowed }) => allowed)
      : givers.flatMap(({ ownTypes }) => (ownTypes?.includes(type) ? [ownTypes] : []));
    const own = new Set(givers);
    // A declaration can tell the other container by its pieces, and the types alone have placed it there.
    const tellsOther = (each: PropertyDeclaration): boolean =>
      placed[index].size > 0 && !placed[index].has(each) && placed.some((held) => held.has(each));
    const kindGivers = holding.flatMap((group) => group.givers ?? []);
    return {
      // A declaration that only writes children takes null as well.
      allowed: typed.length > 0
        ? unionAllowedTypes(typed).filter((kind) => kind === type || kind === SCHEMA_TYPE_NULL)
        : [type, SCHEMA_TYPE_NULL],
      declarations: declarations.filter(
        (each) =>
          own.has(each) ||
          !(outsiders.has(each) || (telling.has(each) && statesType(each)) || tellsOther(each)),
      ),
      ...(kindGivers.length > 0 && { givers: kindGivers }),
    };
  });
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

/** Tell whether a declaration states a value without children and a container in one type. */
const isMixed = (declaration: PropertyDeclaration): boolean =>
  statesType(declaration) &&
  holdsScalar(declaration) &&
  (foldAllowedTypes(declaration.ownTypes) & CONTAINER_KIND_MASK) !== 0;

/** Tell whether a declaration takes a value without children besides null. */
const holdsScalar = ({ ownTypes }: PropertyDeclaration): boolean =>
  (foldAllowedTypes(ownTypes) & SCALAR_KIND_MASK) !== 0;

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
