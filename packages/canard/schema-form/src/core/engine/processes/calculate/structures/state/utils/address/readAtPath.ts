import { getOwnProperty } from '@winglet/common-utils/object';

import type { ReactionPath } from '../../types/reactionPath';
import { isContainer } from '../values/isContainer';

/**
 * Read exactly what a root output exposes at a typed path.
 * @param root - The root value of the observation or write overlay.
 * @param path - The root-relative address.
 * @returns The own value at the path, or absence.
 */
export function readAtPath(root: unknown, path: ReactionPath): unknown {
  for (const step of path) {
    if (
      !isContainer(root) ||
      Array.isArray(root) !== (typeof step === 'number')
    )
      return undefined;
    root = getOwnProperty(root, String(step));
  }
  return root;
}
