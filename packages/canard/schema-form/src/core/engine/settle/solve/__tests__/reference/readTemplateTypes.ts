import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';

/**
 * Read the static allowed types from a blueprint template.
 * @param template - Analyzed field template
 * @returns Its authored kind list with nullability restored
 */
export const readTemplateTypes = (
  template: BlueprintNode,
): readonly SchemaTypeName[] => {
  const { schemaType } = template;
  const types =
    schemaType === undefined
      ? []
      : isArray(schemaType)
        ? schemaType
        : [schemaType];
  return template.isNullable && !types.includes('null')
    ? [...types, 'null']
    : types;
};
