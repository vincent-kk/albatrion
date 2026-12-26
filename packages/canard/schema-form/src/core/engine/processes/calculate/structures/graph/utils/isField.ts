import { ARRAY, LEAF, OBJECT } from '../constants/occurrenceKinds';

/**
 * Tell an occurrence that shows a value of the form from a rule, a selection or a virtual group.
 * @param kind - The kind of the occurrence.
 * @returns Whether it is a field, which counts toward the structure limit while it is live.
 */
export function isField(kind: number): boolean {
  return kind === LEAF || kind === OBJECT || kind === ARRAY;
}
