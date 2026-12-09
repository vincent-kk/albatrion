import type { Kind } from '../types';

/**
 * Key an item fold by its runtime kinds, excluding integer refinement and nullability.
 * @param types - Allowed interpretations of one candidate or reading.
 * @returns Stable key for the corresponding kind group.
 */
export function itemFoldKey(types: readonly Kind[]): string {
  const kinds = types
    .filter((type) => type !== 'null')
    .map((type) => (type === 'integer' ? 'number' : type));
  return [...new Set(kinds)].sort().join(',') || 'null';
}
