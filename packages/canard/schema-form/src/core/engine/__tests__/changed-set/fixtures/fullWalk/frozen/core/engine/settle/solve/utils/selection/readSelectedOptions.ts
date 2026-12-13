// Frozen for judge W from src/core/engine/settle/solve/utils/selection/readSelectedOptions.ts at 544b08ba1.
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import type { PropertyDeclaration } from '@/schema-form/core/engine/blueprint';
import type { StaticChoices } from '@/schema-form/core/engine/types/staticChoices';

/** Common projection options without any authored overrides. */
const DEFAULT_PROJECTION: StaticChoices = Object.freeze({
  omitEmpty: true,
  omitTrailingEmpty: false,
  propertyOrder: EMPTY_ARRAY,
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
    propertyOrder: options.propertyOrder ?? EMPTY_ARRAY,
    trim: options.trim ?? false,
  };
};
