import { isArrayTemplate } from './isArrayTemplate';
import type { Field, Kind } from './types';

/**
 * Identify an array position whose solved kinds use null as an empty marker.
 * @param field - Occurrence whose parent supplies the array shape.
 * @param types - Effective kinds after selection and nullable expansion.
 * @returns Whether null denotes absence for this item.
 */
export function isArrayLeaf(field: Field, types: readonly Kind[]): boolean {
  return (
    isArrayTemplate(field.parent?.template) &&
    !types.includes('null') &&
    (types.length > 1 || (types[0] !== 'object' && types[0] !== 'array'))
  );
}
