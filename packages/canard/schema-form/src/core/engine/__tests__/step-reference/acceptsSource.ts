import { readInput } from './readInput';
import type { Kind, Value } from './types';

/**
 * Identify a source that a field reads before composition and omission.
 * @param value - Raw source supplied at a field or an opaque place.
 * @param types - Selected field kinds, absent for a place without a field.
 * @returns Whether this place has a present, accepted source.
 */
export function acceptsSource(value: Value, types?: readonly Kind[]): boolean {
  return value !== undefined &&
    (types === undefined || readInput(value, types) !== undefined);
}
