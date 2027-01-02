import { append } from '../append';
import type { SchemaDeclaration } from './compiledTemplate';
import type { VirtualGroup } from './readVirtualGroups';

/**
 * Add what each virtual group declares for its members to the members' contributions.
 * Element `index` of the group's `default` tuple becomes member `index`'s `default`; the
 * group's `derived` is kept whole and its element is taken when the formula runs.
 * @param groups - Views of the owning object, with their member controls.
 * @param properties - Child contributions of the owner, keyed by real property name.
 */
export function bindVirtualMembers(
  groups: readonly VirtualGroup[],
  properties: Pick<ReadonlyMap<string, SchemaDeclaration[]>, 'get'>,
): void {
  for (const { name, members, input, owner, memberControls } of groups) {
    if (Object.keys(memberControls).length === 0) continue;
    const tuple = memberControls.default;
    members.forEach((member, index) => {
      properties.get(member)?.push({
        schema: {
          controls: {
            ...memberControls,
            ...(Array.isArray(tuple) && { default: tuple[index] }),
          },
        },
        schemaPath: append(input.schemaPath, 'controls'),
        rank: input.rank,
        conditions: owner.conditions,
        controlGroup: true,
        ...(input.conditions.length > 0 && { virtualGroupGate: name }),
        element: { group: name, index, length: members.length },
      });
    });
  }
}
