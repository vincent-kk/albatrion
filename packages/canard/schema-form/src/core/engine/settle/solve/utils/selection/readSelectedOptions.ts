import { isPlainObject } from '@winglet/common-utils/filter';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { StaticChoices } from '../../../../types/staticChoices';

/**
 * Pick output options by authored key presence after selection.
 * @param selected - Eligible contributions in declaration order
 * @returns Effective projection options with ordinary defaults restored for undefined
 */
export const readSelectedOptions = (
  selected: readonly PropertyDeclaration[],
): StaticChoices => {
  const structural = selected.filter(({ role }) => role === 'declaration');
  const options: Partial<{
    -readonly [Key in keyof StaticChoices]: StaticChoices[Key];
  }> = {};
  for (const declaration of selected) {
    if (
      (declaration.context === 'conjunction' || structural.length === 1) &&
      typeof declaration.schema === 'object' &&
      isPlainObject<Partial<StaticChoices>>(declaration.schema.options)
    )
      Object.assign(options, declaration.schema.options);
  }
  return {
    omitEmpty: options.omitEmpty ?? true,
    omitTrailingEmpty: options.omitTrailingEmpty ?? false,
    propertyOrder: options.propertyOrder ?? [],
    trim: options.trim ?? false,
  };
};
