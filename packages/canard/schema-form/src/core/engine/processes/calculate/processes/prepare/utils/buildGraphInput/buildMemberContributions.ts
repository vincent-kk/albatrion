import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_OVERLAY,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { descendGateHosts } from '../../../../../compile';
import { VIRTUAL_MEMBER_GATE_EDGE } from '../../constants/gateEdge';
import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope, ChildBinding, ParentBinding } from '../../types/buildScope';
import { emptyReadonlySet } from '../../../../../../foundations/utils/emptyReadonlySet';
import { buildContribution } from './buildContribution';

/**
 * Build what the parent's virtual groups declare for one member, as contributions of the member: a group's
 * `default` gives its element at the member's position, its `derived` is kept whole with the element to take.
 * Sources are each group declaration (hosted at the group) followed by the parent's controls addressed to the
 * group (hosted at the parent, behind the group declaration's gates). The member's groups are read from the parent's
 * index, so the cost follows the member's groups, not the parent's children.
 * @param scope - The build's caches
 * @param parent - The member's parent
 * @param child - The member
 * @returns The element contributions in source order; the shared empty list when the member is in no group
 */
export function buildMemberContributions(
  scope: BuildScope,
  parent: ParentBinding,
  child: ChildBinding,
): readonly ContributionInput[] {
  const target = child.own[0];
  const groups = typeof child.name === 'string' ? parent.members.get(child.name) : undefined;
  if (!target || !groups) return EMPTY_ARRAY;
  const additions: ContributionInput[] = [];
  for (const { entry: { name: group, node, declarations }, index, addressed } of groups) {
    const sources = declarations.flatMap((declaration) => [
      { declaration, isGroupHosted: true },
      ...addressed.map((source) => ({
        declaration: { ...source, gates: [...declaration.gates, ...source.gates] },
        isGroupHosted: false,
      })),
    ]);
    for (const { declaration, isGroupHosted } of sources) {
      const member = readMemberControls(declaration, index);
      if (!member) continue;
      const bound: PropertyDeclaration = Object.freeze({
        ...declaration, name: target.name, path: target.path, schema: Object.freeze({ controls: member }),
        gates: descendGateHosts(declaration.gates, VIRTUAL_MEMBER_GATE_EDGE),
        role: DECLARATION_ROLE_OVERLAY, context: DECLARATION_CONTEXT_CONJUNCTION, scope: DECLARATION_SCOPE_NODE,
      });
      additions.push(buildContribution(scope, bound, {
        node: child.node,
        host: isGroupHosted ? { climbSteps: 1, group } : { climbSteps: 1 },
        group,
        perTarget: declaration.ownTypes !== undefined,
        actives: emptyReadonlySet,
        isOwn: false,
        source: typeof declaration.schema === 'object' && isPlainObject(declaration.schema.controls) ? declaration.schema.controls : undefined,
        element: { index, length: node.fields?.length ?? 0 },
      }));
    }
  }
  return additions;
}

/**
 * Read the element controls a group source supplies for one member.
 * @param declaration - A group declaration or a control addressed to the group
 * @param index - The member's position in the group
 * @returns `default` (the element) and `derived` (whole) when authored; undefined when neither is
 */
function readMemberControls(declaration: PropertyDeclaration, index: number): Record<string, unknown> | undefined {
  const { schema } = declaration;
  const controls = typeof schema === 'object' ? schema.controls : undefined;
  if (typeof controls !== 'object' || controls === null || Array.isArray(controls)) return undefined;
  const member: Record<string, unknown> = {};
  if (CONTROL_KEY.default in controls) member.default = Array.isArray(controls.default) ? controls.default[index] : undefined;
  if (CONTROL_KEY.derived in controls) member.derived = controls.derived;
  return Object.keys(member).length > 0 ? member : undefined;
}
