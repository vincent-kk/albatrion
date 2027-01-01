import { hasHandlers } from '../../../../../structures/graph/utils/hasHandlers';
import type { State } from '../../../../../structures/state/types/state';
import type { WaveRequests } from '../observe/observeRules';
import { installFormula } from './installFormula';
import { proposeWave } from './proposeWave';

/**
 * Install what the rules of a wave ask for: the formulas first, then the handlers' writes, where a later one wins. A form
 * without handlers has one request for each field, which no other one meets, so nothing has to be folded.
 * @param state - The state in the reaction phase; journals the sources.
 * @param requests - The requests, all read from the form the wave started with.
 * @throws BudgetError when a value reaches past the structure limit.
 */
export function installRequests(state: State, requests: WaveRequests): void {
  if (hasHandlers(state.graph)) return proposeWave(state, requests);
  // An earlier request can end the row of a later one.
  for (const [id, value] of requests.derived)
    if (!state.work.endedOccurrences.has(id)) installFormula(state, id, value);
}
