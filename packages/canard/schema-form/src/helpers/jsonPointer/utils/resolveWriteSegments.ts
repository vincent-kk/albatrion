import { parsePointerSegments } from './parsePointerSegments';
import { resolvePointer } from './resolvePointer';

/**
 * Resolve an authored injection destination to absolute data names.
 * @param sourcePath - Canonical data address of the firing occurrence.
 * @param pointer - Authored destination in the form's extended pointer syntax.
 * @returns Names for a write, null above the root, or undefined for an invalid operator.
 */
export function resolveWriteSegments(
  sourcePath: string,
  pointer: string,
): readonly string[] | null | undefined {
  const path = resolvePointer(sourcePath, pointer, 'absent');
  if (path === undefined) return null;
  const segments = parsePointerSegments(path);
  return segments.every((segment) => typeof segment === 'string')
    ? segments
    : undefined;
}
