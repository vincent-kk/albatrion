// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type {
  BlueprintGateEdge,
  PropertyDeclaration,
} from '../../../../../../../blueprint/index';
import type {
  BoundDeclaration,
  GateFrame,
} from '../../../../../types/boundDeclaration';
import { childControlContribution } from './childControlContribution';

/**
 * Decide whether a fragment's positional keywords declare one array position.
 * @param index - Array position of the child
 * @param prefixItems - The fragment's `prefixItems`
 * @param items - The fragment's `items`, a template or a legacy tuple
 * @param additionalItems - The fragment's tail template after a legacy tuple
 * @returns Whether a fixed position or a tail template the fragment authors covers the index
 */
const declaresPosition = (
  index: number,
  prefixItems: unknown,
  items: unknown,
  additionalItems: unknown,
): boolean => {
  if (isArray(prefixItems))
    return index < prefixItems.length || isPlainObject(items);
  if (isArray(items))
    return index < items.length || isPlainObject(additionalItems);
  return isPlainObject(items);
};

/**
 * Materialize authored child settings at a concrete property occurrence.
 * @param ancestors - Potential declarations of this field's direct owner
 * @param host - Bound owner address in the current layout
 * @param target - The child's own structural and overlay declarations
 * @param name - Current property name or fixed/repeated array index
 * @param frame - Target's frame, with this owner as its parent.
 * @param edge - Kind of edge joining the owner and target.
 * @returns Authored contributions from fields groups and child-declaring fragments
 */
export const readChildControlDeclarations = (
  ancestors: readonly PropertyDeclaration[],
  host: string,
  target: readonly PropertyDeclaration[],
  name: string | number,
  frame: GateFrame,
  edge: BlueprintGateEdge,
): BoundDeclaration[] => {
  const first = target[0];
  if (!first) return [];
  const additions: BoundDeclaration[] = [];
  for (const owner of ancestors) {
    const { schema, scope } = owner;
    if (typeof schema !== 'object' || !isPlainObject(schema.controls)) continue;
    const {
      active: _active,
      fields,
      discriminator: _discriminator,
      ...controls
    } = schema.controls;
    const namesChild =
      typeof name === 'string'
        ? isPlainObject(schema.properties) &&
          hasOwnProperty(schema.properties, name)
        : declaresPosition(
            name,
            schema.prefixItems,
            schema.items,
            schema.additionalItems,
          );
    if (scope === 'fragment' && namesChild && Object.keys(controls).length > 0)
      additions.push(
        childControlContribution(
          owner,
          first,
          host,
          owner.schemaPath,
          controls,
          { frame, edge },
        ),
      );
    if (typeof name !== 'string' || !isArray(fields)) continue;
    for (const [index, group] of fields.entries()) {
      if (
        !isPlainObject(group) ||
        !isArray(group.targets) ||
        !group.targets.includes(name) ||
        !isPlainObject(group.controls)
      )
        continue;
      const schemaPath = appendSegment(
        appendSegment(appendSegment(owner.schemaPath, 'controls'), 'fields'),
        index,
      );
      additions.push(
        childControlContribution(
          owner,
          first,
          host,
          schemaPath,
          group.controls,
          { frame, edge },
          owner.childActiveGates?.[index],
        ),
      );
    }
  }
  return additions;
};
