import type { GateCoordinate } from '../../../../../../../../structures/graph/types/selection';
import type { AnswerNeeds } from '../../../../../../types/answerNeeds';

/**
 * List the occurrences behind some decisions, each once, with the place of each decision among them.
 * @param needed - The decisions.
 */
export function readNeeds(needed: readonly GateCoordinate[]): AnswerNeeds {
  const consumed = [...new Set(needed.map(({ occurrence }) => occurrence))];
  const places = new Map(
    needed.map((gate) => [gate, consumed.indexOf(gate.occurrence)]),
  );
  return { consumed, places };
}
