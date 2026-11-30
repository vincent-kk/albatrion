import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { ResolvedWritePath } from './resolveWritePath';
import { splitSource } from '../../../utils/sources/splitSource';

/**
 * Supply the compatible enclosing containers for an effective descendant write.
 * @param sources - Working version to edit
 * @param path - Parent-first resolved destination
 * @param read - Working values before this write
 * @param recordWrite - Collect each ancestor address installed by this call
 */
export function ensureWriteAncestors(
  sources: SourceEditor,
  path: ResolvedWritePath,
  read: (path: FieldPath) => ModelValue,
  recordWrite: (path: FieldPath) => void,
): void {
  for (let index = 0; index + 1 < path.length; index++) {
    const { source } = path[index];
    const next = path[index + 1].source.path.at(-1);
    const value = read(source.path);
    const split = splitSource(source);
    if (typeof next === 'number') {
      const array = split.array;
      if (isArray(value) && array && array.length > next) continue;
      sources.set(source.slot, {
        ...split,
        value: undefined,
        rawContainer: 'array',
        array: {
          length: Math.max(array?.length ?? 0, next + 1),
          rawExtras: array?.rawExtras ?? [],
        },
      });
      recordWrite(source.path);
    } else if (!isPlainObject(value) || split.object === undefined) {
      sources.set(source.slot, {
        ...split,
        value: undefined,
        rawContainer: 'object',
        object: split.object ?? {},
      });
      recordWrite(source.path);
    }
  }
}
