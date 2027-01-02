import { hasOwnProperty } from '@winglet/common-utils/lib';

import { append } from '../append';
import { compileExpression } from '../compileExpression';
import type { Schema } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';

/**
 * Compile child-directed settings in the owning object's expression scope.
 * @param owner - Slot contribution that owns the controls.
 * @param controls - Child controls already checked for legal names.
 * @param schemaPath - Original controls location.
 * @param depth - Original expression host depth.
 * @returns A synthetic contribution ordered at its actual authored owner.
 */
export function controlGroup(
  owner: SchemaDeclaration,
  controls: Schema,
  schemaPath: string,
  depth: number,
): SchemaDeclaration {
  const gates = hasOwnProperty(controls, 'active')
    ? [
        ...owner.conditions,
        {
          kind: 'active' as const,
          schemaPath: append(schemaPath, 'active'),
          depth,
          expression: compileExpression(controls.active, 'active'),
        },
      ]
    : owner.conditions;
  return {
    schema: { controls },
    schemaPath,
    rank: owner.rank,
    ...(owner.referencePriority && { referencePriority: owner.referencePriority }),
    conditions: gates,
    controlGroup: true,
  };
}
