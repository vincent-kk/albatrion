// Frozen from 5d8267fd8 for the independent Solve oracle.
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../../../../blueprint/index';
import type { SelectedControl } from '../../../../../types/selectedControl';
import { readSelectedControl } from './readSelectedControl';

/**
 * Select the default facet, including authored undefined.
 * @param selected - Eligible authored declarations in increasing rank
 * @returns Deciding controls.default or standard default contribution
 */
export const readSelectedDefault = <Declaration extends PropertyDeclaration>(
  selected: readonly Declaration[],
): SelectedControl<Declaration> | undefined => {
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    const { schema } = declaration;
    if (typeof schema !== 'object') continue;
    const control = readSelectedControl([declaration], 'default');
    if (control) return control;
    if (hasOwnProperty(schema, 'default'))
      return {
        declaration,
        schemaPath: appendSegment(declaration.schemaPath, 'default'),
        value: schema.default,
      };
  }
  return undefined;
};
