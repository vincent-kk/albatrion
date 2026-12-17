import {
  JSONPointer as $,
  appendSegment,
} from '@/schema-form/helpers/jsonPointer';

/**
 * Format an address as a product JSON pointer, including literal reserved segments; the root is ''.
 * @param segments - Names and positions from the root.
 * @returns The pointer.
 */
export function formatPath(segments: readonly (string | number)[]): string {
  let path: string = $.Root;
  for (const segment of segments) path = appendSegment(path, segment);
  return path;
}
