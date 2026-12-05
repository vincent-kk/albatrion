// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type { BoundDeclaration } from '../../../../../types/boundDeclaration';

/**
 * Collect watched paths at a target from all its declarations.
 * @param declarations - Authored alternatives, including inactive ones
 * @param pointer - Current target pointer for local relative reads
 * @returns Resolved paths from array-valued watch controls keyed by their authored text, in first-occurrence order;
 * the model's dependency list de-duplicates by that text, so two spellings of one address stay two inputs
 */
export const readAuthoredWatches = (
  declarations: readonly BoundDeclaration[],
  pointer: string,
): ReadonlyMap<string, string> => {
  const paths = new Map<string, string>();
  for (const { schema, scope, controlHost } of declarations) {
    if (
      scope !== 'node' ||
      typeof schema !== 'object' ||
      !isPlainObject(schema.controls)
    )
      continue;
    const { watch } = schema.controls;
    if (!isArray(watch)) continue;
    for (const path of watch)
      if (typeof path === 'string' && !paths.has(path))
        paths.set(path, resolvePointer(controlHost ?? pointer, path));
  }
  return paths;
};
