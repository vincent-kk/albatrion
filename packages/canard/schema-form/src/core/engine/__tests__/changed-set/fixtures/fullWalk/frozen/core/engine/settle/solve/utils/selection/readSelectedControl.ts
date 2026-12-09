// Frozen for judge W from src/core/engine/settle/solve/utils/selection/readSelectedControl.ts at 544b08ba1.
import { isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '../../../../../../helpers/jsonPointer/utils/appendSegment';

import type { PropertyDeclaration } from '@/schema-form/core/engine/blueprint';
import type { SelectedControl } from '@/schema-form/core/engine/settle/solve/types/selectedControl';

/**
 * Select a single control by key presence in declaration order.
 * @param selected - Currently eligible contributions
 * @param name - Authored control key
 * @returns Last eligible contribution carrying the key
 */
export const readSelectedControl = <Declaration extends PropertyDeclaration>(
  selected: readonly Declaration[],
  name: string,
): SelectedControl<Declaration> | undefined => {
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    const { schema, scope } = declaration;
    if (
      scope !== 'node' ||
      typeof schema !== 'object' ||
      !isPlainObject(schema.controls) ||
      !hasOwnProperty(schema.controls, name)
    )
      continue;
    return {
      declaration,
      schemaPath: appendSegment(
        appendSegment(declaration.schemaPath, 'controls'),
        name,
      ),
      value: schema.controls[name],
    };
  }
  return undefined;
};
