import { JSONPointer as $ } from '../constants/JSONPointer';
import { isAbsolutePointer } from './isAbsolutePointer';
import { parseStandardPointer } from './parseStandardPointer';
import { stripFragment } from './stripFragment';

/**
 * Resolve an authored injection destination to absolute data names.
 * @param origin - Already decoded field path of the firing occurrence.
 * @param pointer - Authored destination using JSON Pointer escapes and relative dot steps.
 * @returns Plain names whose key or array-index meaning is decided on application.
 * @throws RangeError when a relative parent step crosses the root.
 */
export function resolveWriteSegments(
  origin: readonly (string | number)[],
  pointer: string,
): readonly string[] {
  if (pointer === $.Root || isAbsolutePointer(pointer))
    return parseStandardPointer(stripFragment(pointer));

  const names = origin.map(String);
  for (const segment of parseStandardPointer($.Separator + pointer)) {
    if (segment === $.Current) continue;
    if (segment === $.Parent) {
      if (names.length === 0)
        throw new RangeError('Injection path escapes root: ' + pointer);
      names.pop();
    } else names.push(segment);
  }
  return names;
}
