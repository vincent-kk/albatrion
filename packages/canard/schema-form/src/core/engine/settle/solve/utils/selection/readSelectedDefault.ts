import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';
import { readSelectedControl } from './readSelectedControl';
import type { SelectedControl } from './readSelectedControl';

/**
 * Select the default facet, including authored undefined.
 * @param selected - Eligible authored declarations in increasing rank
 * @returns Deciding controls.default or standard default contribution
 */
export const readSelectedDefault = (
  selected: readonly PropertyDeclaration[],
): SelectedControl | undefined => {
  const structuralCount = selected.filter(
    ({ role }) => role === 'declaration',
  ).length;
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    const { schema, context } = declaration;
    if (
      typeof schema !== 'object' ||
      (context === 'declaration' && structuralCount !== 1)
    )
      continue;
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
