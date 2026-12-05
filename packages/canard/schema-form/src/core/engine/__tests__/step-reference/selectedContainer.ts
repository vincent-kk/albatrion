import type { Kind } from './types';

/**
 * Identify an unambiguous selected object or array kind.
 * @param types - Selected effective kinds.
 * @returns Container kind when only one container kind is permitted.
 */
export function selectedContainer(
  types: readonly Kind[] | undefined,
): 'array' | 'object' | undefined {
  if (!types) return undefined;
  const array = types.includes('array');
  const object = types.includes('object');
  if (array !== object) return array ? 'array' : 'object';
  return undefined;
}
