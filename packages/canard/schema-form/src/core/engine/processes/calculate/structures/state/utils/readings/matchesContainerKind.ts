import { OBJECT } from '../../../graph/constants/occurrenceKinds';

/**
 * Tell whether a container of one kind can read a source as itself.
 * @param kind - `OBJECT` or `ARRAY`.
 * @param source - The stored source.
 * @returns True for a non-array object, plain or opaque, at an object and for an array at an array.
 */
export function matchesContainerKind(kind: number, source: unknown): boolean {
  if (kind !== OBJECT) return Array.isArray(source);
  return (
    source !== null && typeof source === 'object' && !Array.isArray(source)
  );
}
