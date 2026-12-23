import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';

/**
 * Tell an occurrence that shows a value of the form from a rule or a selection.
 * @param kind - The kind of the occurrence.
 * @returns Whether it is a field.
 */
export function isField(kind: number): boolean {
  return kind === LEAF || kind === OBJECT || kind === ARRAY;
}
