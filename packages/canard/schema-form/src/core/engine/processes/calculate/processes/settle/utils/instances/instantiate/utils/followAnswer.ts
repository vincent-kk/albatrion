import type { PlaceAnswer } from '../../../../../../structures/graph/types/graphAdmission';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';

/**
 * Find the occurrence that decides an answer. One the place itself was handed is followed to where it comes from.
 * @param enclosing - The instance that holds the place.
 * @param answer - What the place answers.
 */
export const followAnswer = (
  enclosing: InstanceMap,
  { occurrence }: PlaceAnswer,
): number => enclosing.forwarded?.get(occurrence) ?? enclosing[occurrence];
