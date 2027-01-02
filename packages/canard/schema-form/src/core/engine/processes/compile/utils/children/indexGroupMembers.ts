import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type {
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../structures/blueprint';
import type { GroupMembership } from '../../types/groupMembership';
import { readAddressedDeclarations } from './readAddressedDeclarations';

/**
 * Index a parent's virtual groups by member name, once per parent declaration list (the builder reads it per child, so
 * describing a layout stays linear in its children plus their groups): each group with a declaration lists each of
 * its members at the member's first position, in the parent's entry order.
 * @param parent - The parent template.
 * @param parentOwn - The parent's own declarations; their controls addressed to a group are read here.
 * @returns The memberships of each member name.
 */
export function indexGroupMembers(
  { childEntries, childGates }: Pick<BlueprintNode, 'childEntries' | 'childGates'>,
  parentOwn: readonly PropertyDeclaration[],
): ReadonlyMap<string, readonly GroupMembership[]> {
  const members = new Map<string, GroupMembership[]>();
  for (const entry of childEntries) {
    const { node, declarations, name } = entry;
    if (node.kind !== NODE_TYPE_VIRTUAL || !node.fields || !declarations[0]) continue;
    const addressed = readAddressedDeclarations(parentOwn, childGates, declarations[0], name, NODE_TYPE_VIRTUAL);
    node.fields.forEach((member, index) => {
      const listed = members.get(member) ?? [];
      if (listed.at(-1)?.entry !== entry) listed.push({ entry, index, addressed });
      members.set(member, listed);
    });
  }
  return members;
}
