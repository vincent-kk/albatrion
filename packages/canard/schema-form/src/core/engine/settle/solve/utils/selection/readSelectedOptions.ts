import { isPlainObject } from '@winglet/common-utils/filter';

import type { PropertyDeclaration } from '../../../../blueprint';
import type { StaticChoices } from '../../../../types/staticChoices';
import { EMPTY_PROPERTY_ORDER } from '../../constants/emptyPropertyOrder';

/** Common projection options without any authored overrides. */
const DEFAULT_PROJECTION: StaticChoices = Object.freeze({
  omitEmpty: true,
  omitTrailingEmpty: false,
  propertyOrder: EMPTY_PROPERTY_ORDER,
  trim: false,
});

/**
 * Pick output options by authored key presence after selection.
 * @param selected - Eligible contributions in declaration order
 * @returns Effective projection options with ordinary defaults restored for undefined
 */
export const readSelectedOptions = (
  selected: readonly PropertyDeclaration[],
): StaticChoices => {
  let options: Partial<{
    -readonly [Key in keyof StaticChoices]: StaticChoices[Key];
  }> | undefined;
  for (const declaration of selected) {
    if (
      typeof declaration.schema === 'object' &&
      isPlainObject<Partial<StaticChoices>>(declaration.schema.options)
    )
      Object.assign((options ??= {}), declaration.schema.options);
  }
  if (!options) return DEFAULT_PROJECTION;
  return {
    omitEmpty: options.omitEmpty ?? true,
    omitTrailingEmpty: options.omitTrailingEmpty ?? false,
    propertyOrder: options.propertyOrder ?? EMPTY_PROPERTY_ORDER,
    trim: options.trim ?? false,
  };
};
