import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import {
  DECLARATION_ROLE_OVERLAY,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import {
  type BlueprintGateEdge,
  type BlueprintNode,
  type PropertyDeclaration,
} from '../../../../structures/blueprint';
import { descendGateHosts } from './descendGateHosts';
import { listInheritedGates } from './listInheritedGates';
import { readEntryGate } from './readEntryGate';

/**
 * Bind each `controls.fields` entry that targets the child by name. Each
 * keeps its author's identity, rank and context, is an overlay at its author's address, and carries the gates under which its author
 * gives children (and the entry's own active gate) rebased onto the child. Validation-only authors are skipped, and so is one in an
 * open alternative that gives no children. What an open alternative gives a child supplies only beside the sole shape of the child, as
 * what it declares there does.
 * @param parentOwn - The parent's own declarations
 * @param childGates - The conditions under which those in an open alternative give children (`BlueprintNode.childGates`)
 * @param target - The child's first own declaration; it supplies the child's name and address
 * @param name - Property name or array position. Only named children can be targeted.
 * @param edge - Kind of the edge from the parent to the child
 * @returns The bound declarations in the parent's declaration order; the shared empty list when none
 */
export function readAddressedDeclarations(
  parentOwn: readonly PropertyDeclaration[],
  childGates: BlueprintNode['childGates'],
  target: PropertyDeclaration,
  name: string | number,
  edge: BlueprintGateEdge,
): readonly PropertyDeclaration[] {
  if (typeof name !== 'string') return EMPTY_ARRAY;
  let additions: PropertyDeclaration[] | undefined;
  for (const owner of parentOwn) {
    const { schema } = owner;
    if (owner.isValidationOnly || typeof schema !== 'object' || !isPlainObject(schema.controls)) continue;
    const { fields } = schema.controls;
    if (!isArray(fields)) continue;
    const gates = childGates?.has(owner.id) ? childGates.get(owner.id) : listInheritedGates(owner.gates);
    if (!gates) continue;
    fields.forEach((group: unknown, index) => {
      if (!isPlainObject(group) || !isArray(group.targets) || !group.targets.includes(name) || !isPlainObject(group.controls)) return;
      const extra = readEntryGate(owner, index, childGates);
      (additions ??= []).push(Object.freeze({
        ...owner, name: target.name, path: target.path,
        schemaPath: appendSegment(appendSegment(appendSegment(owner.schemaPath, 'controls'), 'fields'), index),
        schema: Object.freeze({ controls: group.controls }),
        gates: descendGateHosts(extra ? [...gates, extra] : gates, edge),
        role: DECLARATION_ROLE_OVERLAY, scope: DECLARATION_SCOPE_NODE,
      }));
    });
  }
  return additions ?? EMPTY_ARRAY;
}
