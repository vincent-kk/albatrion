import { isPlainObject } from '@winglet/common-utils/filter';

import type { ProjectedField } from '../../../types/projectedField';

/**
 * Find arrays that can mask positions using their selected trailing projection.
 * @param root - Provisional tree, including templates with undecided options
 * @returns Concrete array host pointers with a potentially enabled suffix mask
 */
export const generalCollectTrimmedArrays = (
  root: ProjectedField,
): readonly string[] => {
  const hosts = new Set<string>();
  const pending = [root];
  for (const field of pending) {
    pending.push(...field.children);
    if (!field.types.includes('array')) continue;
    if (
      field.declarations.some(
        ({ schema }) =>
          typeof schema === 'object' &&
          isPlainObject(schema.options) &&
          schema.options.omitTrailingEmpty === true,
      )
    )
      hosts.add(field.pointer);
  }
  return [...hosts];
};
