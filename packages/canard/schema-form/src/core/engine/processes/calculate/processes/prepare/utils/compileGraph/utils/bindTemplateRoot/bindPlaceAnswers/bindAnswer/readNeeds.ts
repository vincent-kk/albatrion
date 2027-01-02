import type { GateCoordinate } from '../../../../../../../../structures/graph/types/selection';
import type { AnswerNeeds } from '../../../../../../types/answerNeeds';

/**
 * List the occurrences behind some decisions, each once, with the place of each decision among them.
 * @param needed - The decisions.
 */
export function readNeeds(needed: readonly GateCoordinate[]): AnswerNeeds {
  const positions = new Map<number, number>();
  for (const { occurrence } of needed)
    if (!positions.has(occurrence)) positions.set(occurrence, positions.size);
  return {
    consumedOccurrences: [...positions.keys()],
    places: new Map(
      needed.map((gate) => [gate, positions.get(gate.occurrence)!]),
    ),
  };
}
