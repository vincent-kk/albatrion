import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import { childControlContribution } from './childControlContribution';

/**
 * Materialize authored child settings at a concrete property occurrence.
 * @param ancestors - Potential declarations of this field's direct owner
 * @param host - Bound owner address in the current layout
 * @param target - The child's own structural and overlay declarations
 * @param name - Current property name or fixed/repeated array index
 * @returns Authored contributions from fields groups and child-declaring fragments
 */
export const readChildControlDeclarations = (
  ancestors: readonly PropertyDeclaration[],
  host: string,
  target: readonly PropertyDeclaration[],
  name: string | number,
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
        : schema.items !== undefined || schema.prefixItems !== undefined;
    if (scope === 'fragment' && namesChild && Object.keys(controls).length > 0)
      additions.push(
        childControlContribution(
          owner,
          first,
          host,
          owner.schemaPath,
          controls,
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
      const activePath = appendSegment(
        appendSegment(schemaPath, 'controls'),
        'active',
      );
      const gate = target
        .flatMap(({ gates }) => gates)
        .find((gate) => gate.schemaPath === activePath);
      additions.push(
        childControlContribution(
          owner,
          first,
          host,
          schemaPath,
          group.controls,
          gate,
        ),
      );
    }
  }
  return additions;
};
