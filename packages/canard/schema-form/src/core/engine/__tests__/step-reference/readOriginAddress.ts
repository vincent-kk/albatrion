import { append } from './append';
import type { Field } from './types';

/**
 * Address a storage occurrence without conflating a named key and an item index.
 * @param field - Field in the reference storage layout.
 * @returns Typed pointer to the field.
 */
export function readOriginAddress(field: Field): string {
  if (!field.parent) return '';
  const token =
    field.itemIndex === undefined ? 's' + field.name : 'n' + field.itemIndex;
  return append(readOriginAddress(field.parent), token);
}
