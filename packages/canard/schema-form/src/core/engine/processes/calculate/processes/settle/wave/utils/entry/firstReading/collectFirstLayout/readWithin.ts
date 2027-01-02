import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { readFormerLayout } from '../readFormerLayout';
import type { Arrival } from '../types/arrival';
import { hadField } from './hadField';

/**
 * Read the conditions of what the input brought as they were decided at its address. A fragment whose object did not
 * stand there has no decision.
 * @param state - The state; read only.
 * @param arrival - What the input brought.
 * @param decide - Reads the conditions around it.
 * @returns The reader for the instance.
 */
export function readWithin(
  state: State,
  arrival: Arrival,
  decide: ReadDecision,
): ReadDecision {
  const { map } = arrival;
  const { boundGates } = state.contentTemplate[map[0]];
  const readHere = (gate: number): unknown => {
    if (state.instanceMap[gate] !== map) return decide(gate);
    const former = arrival.former?.[state.local[gate]];
    const host = boundGates?.get(state.local[gate])?.host;
    return former === undefined ||
      (host !== undefined && !hadField(state, arrival, host))
      ? undefined
      : readFormerLayout(state, former);
  };
  return Object.assign(readHere, { answers: decide.answers });
}
