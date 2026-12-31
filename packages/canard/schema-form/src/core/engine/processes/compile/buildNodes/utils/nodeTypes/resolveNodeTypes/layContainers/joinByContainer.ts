import {
  CONTAINER_KIND_MASK,
  foldAllowedTypes,
} from '../../../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { PropertyDeclaration } from '../../../../../../../structures/blueprint';
import type { VariantGroup } from '../groupVariantTypes';
import type { SlotContainer } from '../listContainers';
import { isMixed } from './isMixed';

/**
 * Join the nodes of a slot that can be the same container. A declaration that names a container beside other types in one list gives one
 * node for all of them, so the children that another declaration writes for this container belong to that node as well. In a node of
 * their own they would miss the types that the first one gives them.
 * @param declarations - Every contribution to the slot.
 * @param groups - The nodes by the types of the declarations.
 * @param containers - The containers that the slot can show at some time. One that a list of types names is in the node of this list, also
 *   where the types that always apply leave it out.
 * @returns The nodes, each container in one of them at most; a joined one stands in the place of the first.
 */
export function joinByContainer(
  declarations: readonly PropertyDeclaration[],
  groups: readonly VariantGroup[],
  containers: readonly SlotContainer[],
): VariantGroup[] {
  const joined: VariantGroup[] = [];
  for (const group of groups.map((each) => addNamed(each, containers))) {
    const own = readContainers(group);
    const same = joined.filter((each) => (readContainers(each) & own) !== 0);
    if (same.length === 0) {
      joined.push(group);
      continue;
    }
    const parts = [...same, group];
    const givers = parts.flatMap((part) => part.givers ?? []);
    joined.splice(joined.indexOf(same[0]), 1, {
      allowed: unionAllowedTypes(parts.map(({ allowed }) => allowed)),
      declarations: declarations.filter((each) =>
        parts.some((part) => part.declarations.includes(each)),
      ),
      ...(givers.length > 0 && { givers }),
    });
    for (const other of same.slice(1)) joined.splice(joined.indexOf(other), 1);
  }
  if (joined.length > 1) return joined;
  // The only node of a slot needs nobody to give it its kinds.
  const [{ allowed, declarations: held }] = joined;
  return [{ allowed, declarations: held }];
}

/** Let a node be the containers that a list of types in it names. */
const addNamed = (
  group: VariantGroup,
  containers: readonly SlotContainer[],
): VariantGroup => {
  const named = containers.filter(
    ({ type, givers }) =>
      !group.allowed.includes(type) &&
      givers.some((each) => isMixed(each) && group.declarations.includes(each)),
  );
  return named.length === 0
    ? group
    : { ...group, allowed: [...group.allowed, ...named.map(({ type }) => type)] };
};

/** The containers that a node can be, as a bit set. */
const readContainers = ({ allowed }: VariantGroup): number =>
  foldAllowedTypes(allowed) & CONTAINER_KIND_MASK;
