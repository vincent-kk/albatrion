import {
  JSONPointer as $,
  PointerOperator,
  parsePointer,
} from '@/schema-form/helpers/jsonPointer';

/**
 * Recognize absolute input-map patterns containing a wildcard segment.
 * @param path - Authored map address; relative and trailing-empty paths are excluded.
 * @returns Whether the parsed path contains a wildcard operator.
 */
export const hasWildcardPath = (path: string): boolean => {
  const parsed = parsePointer(path);
  return (
    parsed.isAbsolute &&
    parsed.segments[parsed.segments.length - 1] !== $.Root &&
    parsed.segments.indexOf(PointerOperator.Wildcard) !== -1
  );
};
