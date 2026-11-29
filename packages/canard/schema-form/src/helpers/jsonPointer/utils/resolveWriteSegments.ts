import { parsePointerSegments } from './parsePointerSegments';
import { resolvePointer } from './resolvePointer';

/**
 * Resolve an authored injection destination to absolute data names.
 * @param sourcePath - Canonical data address of the firing occurrence.
 * @param pointer - Authored destination in the form's extended pointer syntax.
 * @returns Plain names for application, or undefined when the resolved target contains an operator.
 */
export function resolveWriteSegments(
  sourcePath: string,
  pointer: string,
): readonly string[] | undefined {
  const segments = parsePointerSegments(resolvePointer(sourcePath, pointer));
  return segments.every((segment) => typeof segment === 'string')
    ? segments
    : undefined;
}
