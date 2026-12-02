import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { SourceInstall } from '../../../types/sourceInstall';
import { installRawSource } from '../../../utils/sources/installRawSource';
import type { ResolvedWritePath } from './resolveWritePath';

/**
 * Supply the compatible enclosing containers for an effective descendant write.
 * @param install - Source installer for the working step and its prior solution
 * @param path - Parent-first resolved destination
 * @param read - Working values before this write
 */
export function ensureWriteAncestors(
  install: SourceInstall,
  path: ResolvedWritePath,
  read: (path: FieldPath) => ModelValue,
): void {
  for (let index = 0; index + 1 < path.length; index++) {
    const { source, template } = path[index];
    const next = path[index + 1].source.path.at(-1);
    const value = read(source.path);
    if (typeof next === 'number') {
      const array = source.rawContainer === 'array' ? source.array : undefined;
      if (isArray(value) && array && array.length > next) continue;
      installRawSource(
        {
          ...install,
          mode: 'replace',
          ancestor: {
            array: {
              length: Math.max(array?.length ?? 0, next + 1),
              rawExtras: array?.rawExtras ?? EMPTY_ARRAY,
            },
          },
        },
        template,
        source,
        EMPTY_ARRAY,
      );
    } else {
      const object =
        source.rawContainer === 'object' ? source.object : undefined;
      if (isPlainObject(value) && object !== undefined) continue;
      installRawSource(
        { ...install, mode: 'replace', ancestor: {} },
        template,
        source,
        object ?? EMPTY_OBJECT,
      );
    }
  }
}
