import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';

import type { SourceExtent } from '../../../types/sourceExtent';
import type { SourceInstall } from '../../../types/sourceInstall';
import type { FieldSourceContent } from '../../../types/sourceState';
import { withOwnSource } from '../../../utils/sources/withOwnSource';
import type { ResolvedWritePath } from './resolveWritePath';

/**
 * Supply the compatible enclosing containers for an effective descendant write.
 * @param install - Source installer for the working step and its prior solution
 * @param path - Parent-first resolved destination
 */
export function ensureWriteAncestors(
  install: SourceInstall,
  path: ResolvedWritePath,
): void {
  for (let index = 0; index + 1 < path.length; index++) {
    const { source } = path[index];
    const next = path[index + 1].source.path.at(-1);
    let own: FieldSourceContent;
    // Rule F1: an array extension names its new indexes; a supplied empty object changes no own entry.
    let extent: SourceExtent = 'none';
    if (typeof next === 'number') {
      const { array } = source;
      if (array && array.length > next) continue;
      const start = array?.length ?? 0;
      if (start < next) install.recordArrayGap?.(source.slot, start, next);
      extent = Array.from({ length: next + 1 - start }, (_, offset) => start + offset);
      own = {
        storage: 'split',
        rawContainer: 'array',
        value: undefined,
        array: { length: next + 1, rawExtras: array?.rawExtras ?? EMPTY_ARRAY },
      };
    } else {
      if (source.rawContainer === 'object') continue;
      own = {
        storage: 'split',
        rawContainer: 'object',
        value: undefined,
        object: EMPTY_OBJECT,
      };
    }
    install.sources.set(source.slot, withOwnSource(source, own), extent);
    install.recordSourceWrite?.(source.path);
  }
}
