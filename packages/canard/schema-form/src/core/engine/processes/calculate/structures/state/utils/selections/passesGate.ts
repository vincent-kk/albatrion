import type { GateCoordinate } from '../../../graph/types/selection';

/**
 * Tell whether a decision is the one that a coordinate asks for. A condition that throws has no decision: neither side of an
 * `if` passes then, and a piece that it chooses does not apply.
 * @param decision - The decision; anything but a boolean while there is none.
 * @param coordinate - The polarity, and whether the condition must not have it.
 */
export const passesGate = (
  decision: unknown,
  { negated, isRefused }: Pick<GateCoordinate, 'negated' | 'isRefused'>,
): boolean => (decision === !negated) !== (isRefused === true);
