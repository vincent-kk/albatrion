// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintChildEntry,
  PropertyDeclaration,
} from '../../../../../../../blueprint/index';
import type {
  BoundDeclaration,
  GateFrame,
} from '../../../../../types/boundDeclaration';
import type { ProjectionParent } from '../../types/projectionParent';
import { childControlContribution } from './childControlContribution';
import { readChildControlDeclarations } from './readChildControlDeclarations';

/**
 * Bind what the owner's virtual groups declare for one member, as declarations of that member.
 * A group's `default` contributes its element at the member's position; its `derived` is kept
 * whole and the member takes its element when the formula is evaluated.
 * @param entries - The owner's virtual group edges; any other edge is skipped
 * @param owner - Bound owner and its declarations, including fields controls applied to the group
 * @param target - The member's own declarations; the first supplies its address
 * @param name - The member's property name
 * @param frame - Member's normal field frame before the group edge is attached.
 * @returns Contributions at the group's rank and gates, whose expressions and conditions read from the group's address
 */
export const readVirtualMemberDeclarations = (
  entries: readonly BlueprintChildEntry[],
  owner: Pick<ProjectionParent, 'pointer' | 'declarations'>,
  target: readonly PropertyDeclaration[],
  name: string,
  frame: GateFrame,
): BoundDeclaration[] => {
  const first = target[0];
  if (!first) return [];
  const additions: BoundDeclaration[] = [];
  for (const { name: group, node, declarations } of entries) {
    const fields = node.kind === 'virtual' ? node.fields : undefined;
    const index = fields?.indexOf(name) ?? -1;
    if (!fields || index < 0) continue;
    const pointer = appendSegment(owner.pointer, group);
    const groupFrame = { pointer, parent: frame.parent };
    const memberFrame = {
      pointer: frame.pointer,
      parent: groupFrame,
    };
    const addressed = readChildControlDeclarations(
      owner.declarations,
      owner.pointer,
      declarations,
      group,
      groupFrame,
      'virtual',
    );
    const sources = declarations.flatMap((declaration) => [
      { ...declaration, controlHost: pointer },
      ...addressed.map((source) => ({
        ...source,
        controlHost: owner.pointer,
        gates: [...declaration.gates, ...source.gates],
      })),
    ]);
    for (const declaration of sources) {
      const { schema } = declaration;
      if (typeof schema !== 'object' || !isPlainObject(schema.controls))
        continue;
      const { controls } = schema;
      const member: Record<string, unknown> = {};
      if (hasOwnProperty(controls, 'default'))
        member.default = isArray(controls.default)
          ? controls.default[index]
          : undefined;
      if (hasOwnProperty(controls, 'derived'))
        member.derived = controls.derived;
      if (Object.keys(member).length === 0) continue;
      additions.push({
        ...childControlContribution(
          declaration,
          first,
          declaration.controlHost,
          declaration.schemaPath,
          member,
          { frame: memberFrame, edge: 'virtual-member' },
        ),
        tupleElement: { groupPointer: pointer, index, length: fields.length },
      });
    }
  }
  return additions;
};
