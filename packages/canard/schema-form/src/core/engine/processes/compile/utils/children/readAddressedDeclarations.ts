import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_OVERLAY,
  DECLARATION_SCOPE_FRAGMENT,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import type {
  BlueprintGateEdge,
  PropertyDeclaration,
} from '../../../../structures/blueprint';
import { descendGateHosts } from './descendGateHosts';

/**
 * Bind the controls a parent's declarations address to one child, excluding a fragment's own value rules.
 * Include each `controls.fields` entry that targets the child by name. Each
 * keeps its author's identity and rank, is an overlay at its author's address, and carries its author's gates
 * (and the entry's own active gate) rebased onto the child. Validation-only authors are skipped.
 * @param parentOwn - The parent's own declarations
 * @param target - The child's first own declaration; it supplies the child's name and address
 * @param name - Property name or array position of the child
 * @param edge - Kind of the edge from the parent to the child
 * @returns The bound declarations in the parent's declaration order; the shared empty list when none
 */
export function readAddressedDeclarations(
  parentOwn: readonly PropertyDeclaration[],
  target: PropertyDeclaration,
  name: string | number,
  edge: BlueprintGateEdge,
): readonly PropertyDeclaration[] {
  let additions: PropertyDeclaration[] | undefined;
  const bind = (owner: PropertyDeclaration, schemaPath: string, controls: object, extra?: PropertyDeclaration['gates'][number]) =>
    (additions ??= []).push(Object.freeze({
      ...owner, name: target.name, path: target.path, schemaPath, schema: Object.freeze({ controls }),
      gates: descendGateHosts(extra ? [...owner.gates, extra] : owner.gates, edge),
      role: DECLARATION_ROLE_OVERLAY, context: DECLARATION_CONTEXT_CONJUNCTION, scope: DECLARATION_SCOPE_NODE,
    }));
  for (const owner of parentOwn) {
    const { schema } = owner;
    if (owner.isValidationOnly || typeof schema !== 'object' || !isPlainObject(schema.controls)) continue;
    if (owner.scope === DECLARATION_SCOPE_FRAGMENT && declaresChild(schema, name)) {
      const {
        active: _active, fields: _fields, discriminator: _discriminator,
        default: _default, derived: _derived, ...controls
      } = schema.controls;
      if (Object.keys(controls).length > 0) bind(owner, owner.schemaPath, controls);
    }
    const { fields } = schema.controls;
    if (typeof name !== 'string' || !Array.isArray(fields)) continue;
    fields.forEach((group: unknown, index) => {
      if (isPlainObject(group) && Array.isArray(group.targets) && group.targets.includes(name) && isPlainObject(group.controls))
        bind(owner, appendSegment(appendSegment(appendSegment(owner.schemaPath, 'controls'), 'fields'), index), group.controls, owner.childActiveGates?.[index]);
    });
  }
  return additions ?? EMPTY_ARRAY;
}

/**
 * Decide whether a fragment declares the child: a property it lists, or a position its `prefixItems`, legacy
 * tuple `items` or tail template covers.
 * @param schema - The fragment's schema
 * @param name - Property name or array position
 * @returns Whether the fragment declares the child
 */
function declaresChild(schema: Readonly<Record<string, unknown>>, name: string | number): boolean {
  const { properties, prefixItems, items, additionalItems } = schema;
  if (typeof name === 'string') return isPlainObject(properties) && Object.prototype.hasOwnProperty.call(properties, name);
  if (Array.isArray(prefixItems)) return name < prefixItems.length || isPlainObject(items);
  if (Array.isArray(items)) return name < items.length || isPlainObject(additionalItems);
  return isPlainObject(items);
}
