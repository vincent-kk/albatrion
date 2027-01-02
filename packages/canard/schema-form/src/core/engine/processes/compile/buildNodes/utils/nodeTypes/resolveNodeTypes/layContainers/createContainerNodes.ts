import { SCHEMA_TYPE_NULL } from '@/schema-form/constants/jsonSchemaTypes';

import { unionAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { PropertyDeclaration } from '../../../../../../../structures/blueprint';
import { statesType } from '../../../declarations/recordAlternatives/statesType';
import type { VariantGroup } from '../groupVariantTypes';
import type { SlotContainer } from '../listContainers';
import { findOutsiders } from './findOutsiders';

/**
 * Create a node for each of some containers of a slot.
 * @param declarations - Every contribution to the slot.
 * @param groups - The nodes that the slot has; one that holds such a container gives the new node its types.
 * @param containers - The containers that the slot can show at some time.
 * @param wanted - Those among them that get a node.
 * @returns The nodes, each with the declarations that write or give its container and those that tell neither container.
 */
export function createContainerNodes(
  declarations: readonly PropertyDeclaration[],
  groups: readonly VariantGroup[],
  containers: readonly SlotContainer[],
  wanted: readonly SlotContainer[],
): VariantGroup[] {
  if (wanted.length === 0) return [];
  const outsiders = findOutsiders(declarations, groups);
  const telling = new Set(containers.flatMap(({ givers }) => givers));
  const listHeld = ({ type }: SlotContainer) =>
    new Set(groups.flatMap(({ allowedTypes, declarations: held }) => (allowedTypes.includes(type) ? held : [])));
  const placed = containers.map(listHeld);
  return wanted.map((container): VariantGroup => {
    const { type, givers } = container;
    const holding = groups.filter(({ allowedTypes }) => allowedTypes.includes(type));
    const typed = holding.length > 0
      ? holding.map(({ allowedTypes }) => allowedTypes)
      : givers.flatMap(({ ownTypes }) => (ownTypes?.includes(type) ? [ownTypes] : []));
    const own = new Set(givers);
    const here = placed[containers.indexOf(container)];
    // A declaration can tell the other container by its pieces, and the types alone have placed it there.
    const tellsOther = (each: PropertyDeclaration): boolean =>
      here.size > 0 && !here.has(each) && placed.some((held) => held.has(each));
    const kindGivers = holding.flatMap((group) => group.givers ?? []);
    return {
      // A declaration that only writes children takes null as well.
      allowedTypes: typed.length > 0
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
}
