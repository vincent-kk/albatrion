import type { Schema } from '../types';

/**
 * Recognize structural re-entry through the same authored reference and siblings.
 * @param schema - Schema of a candidate field at its referring occurrence.
 * @returns A shape key for the current recursion branch, if this is a reference.
 */
export function referenceShapeKey(schema: Schema): string | undefined {
  if (typeof schema.$ref !== 'string') return undefined;
  return JSON.stringify(schema);
}
