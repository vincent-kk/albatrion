import type { Kind, Reading } from './types';

/**
 * Classify a layout independently of the accepted type intersection.
 * @param types - Types supplied by the deciding declaration or inferred layout.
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
