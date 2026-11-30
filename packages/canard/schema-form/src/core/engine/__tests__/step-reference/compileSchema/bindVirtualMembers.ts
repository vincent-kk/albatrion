import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { compileExpression } from '../compileExpression';
import type { SchemaDeclaration, ScopedCondition } from './compiledTemplate';
import type { VirtualGroup } from './readVirtualGroups';
import { schemaRecord } from './schemaRecord';

/**
 * Add what each virtual group declares for its members to the members' contributions.
 * Element `index` of the group's `default` tuple becomes member `index`'s `default`; the
 * group's `derived` is kept whole and its element is taken when the formula runs.
 * @param groups - Views of the owning object, with their member controls.
 * @param properties - Child contributions of the owner, keyed by real property name.
 * @param depth - Data depth of the owning object; the group sits one level below it.
 */
export function bindVirtualMembers(
  groups: readonly VirtualGroup[],
  properties: Pick<ReadonlyMap<string, SchemaDeclaration[]>, 'get'>,
  depth: number,
): void {
  for (const { members, input, owner, memberControls } of groups) {
    if (Object.keys(memberControls).length === 0) continue;
    const controls = schemaRecord(input.schema.controls ?? {}, 'controls');
    const conditions: readonly ScopedCondition[] = hasOwnProperty(
      controls,
      'active',
    )
      ? [
          ...owner.conditions,
          {
            kind: 'active',
            schemaPath: append(append(input.schemaPath, 'controls'), 'active'),
            depth: depth + 1,
            expression: compileExpression(controls.active, 'active'),
          },
        ]
      : owner.conditions;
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
        conditions,
        controlGroup: true,
        element: { index, length: members.length },
      });
    });
  }
}
