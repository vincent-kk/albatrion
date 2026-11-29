import type { Kind } from './types';

/**
 * Identify an array position whose solved kinds use null as an empty marker.
 * @param types - Effective kinds after selection and nullable expansion.
 * @returns Whether null denotes absence for this item.
 */
export function isArrayLeaf(types: readonly Kind[]): boolean {
  return (
    !types.includes('null') &&
    (types.length > 1 || (types[0] !== 'object' && types[0] !== 'array'))
  );
}
