import type { Kind, Reading } from './types';

/**
 * Classify a layout independently of the accepted type intersection.
 * @param types - Types of the deciding declaration or authored kinds for the fallback row.
 * @returns Public node type, folding integer into number and separating nullability.
 */
export function readNodeType(types: readonly Kind[]): Reading['nodeType'] {
  const kinds = new Set(
    types
      .filter((type) => type !== 'null')
      .map((type) => (type === 'integer' ? 'number' : type)),
  );
  if (kinds.size > 1) return 'union';
  return kinds.values().next().value ?? 'null';
}
