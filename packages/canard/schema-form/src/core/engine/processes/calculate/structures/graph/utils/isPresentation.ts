import { ABSENT_ROWS, FLAG } from '../constants/occurrenceKinds';

/**
 * Tell a rule that is decided once on the settled values, and from which nothing is calculated.
 * @param kind - The kind of the occurrence.
 * @returns Whether it stands for its owner (`Graph.owner`), whose reading shows its result.
 */
export function isPresentation(kind: number): boolean {
  return kind === FLAG || kind === ABSENT_ROWS;
}
