import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../blueprint';

/**
 * Collect watched paths at a target from all its declarations.
 * @param declarations - Authored alternatives, including inactive ones
 * @param pointer - Current target pointer for local relative reads
 * @returns Ordered, deduplicated paths from array-valued watch controls
 */
export const readAuthoredWatches = (
  declarations: readonly PropertyDeclaration[],
  pointer: string,
): readonly string[] => {
  const paths = new Set<string>();
  for (const { schema, scope } of declarations) {
    if (
      scope !== 'node' ||
      typeof schema !== 'object' ||
      !isPlainObject(schema.controls)
    )
      continue;
    const { watch } = schema.controls;
    if (!isArray(watch)) continue;
    for (const path of watch)
      if (typeof path === 'string') paths.add(resolvePointer(pointer, path));
  }
  return [...paths];
};
