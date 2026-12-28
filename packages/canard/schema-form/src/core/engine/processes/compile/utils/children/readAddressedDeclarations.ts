import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_OVERLAY,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  BlueprintGateEdge,
  PropertyDeclaration,
} from '../../../../structures/blueprint';
import { descendGateHosts } from './descendGateHosts';

/**
 * Bind each `controls.fields` entry that targets the child by name. Each
 * keeps its author's identity and rank, is an overlay at its author's address, and carries its author's gates
 * (and the entry's own active gate) rebased onto the child. Validation-only authors are skipped.
 * @param parentOwn - The parent's own declarations
 * @param target - The child's first own declaration; it supplies the child's name and address
 * @param name - Property name or array position. Only named children can be targeted.
 * @param edge - Kind of the edge from the parent to the child
 * @returns The bound declarations in the parent's declaration order; the shared empty list when none
 */
export function readAddressedDeclarations(
  parentOwn: readonly PropertyDeclaration[],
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
    if (!Array.isArray(fields)) continue;
    fields.forEach((group: unknown, index) => {
      if (!isPlainObject(group) || !Array.isArray(group.targets) || !group.targets.includes(name) || !isPlainObject(group.controls)) return;
      const extra = owner.childActiveGates?.[index];
      (additions ??= []).push(Object.freeze({
        ...owner, name: target.name, path: target.path,
        schemaPath: appendSegment(appendSegment(appendSegment(owner.schemaPath, 'controls'), 'fields'), index),
        schema: Object.freeze({ controls: group.controls }),
        gates: descendGateHosts(extra ? [...owner.gates, extra] : owner.gates, edge),
        role: DECLARATION_ROLE_OVERLAY, context: DECLARATION_CONTEXT_CONJUNCTION, scope: DECLARATION_SCOPE_NODE,
      }));
    });
  }
  return additions ?? EMPTY_ARRAY;
}
