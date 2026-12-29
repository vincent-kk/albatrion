import type { State } from '../../../../../structures/state/types/state';
import { renewDecision } from '../decision/renewDecision';
import { publishDecision } from './publishDecision';

/**
 * Decide where a declaration stands at a place, from the conditions of its ways and where those around it stand.
 * @param state - The state; journals the standing and wakes the rows and regions that order their declarations by it.
 * @param id - An occurrence that holds a standing (`Graph.standings`).
 */
export function decideStanding(state: State, id: number): void {
  const standing = renewDecision(state, id, state.snapshot);
  if (standing !== undefined) publishDecision(state, id, standing);
}
