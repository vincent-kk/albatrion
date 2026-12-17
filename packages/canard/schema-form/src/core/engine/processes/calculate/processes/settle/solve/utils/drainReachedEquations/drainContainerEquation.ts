import type { State } from '../../../../../structures/state/types/state';
import { produceOutput } from '../produceOutput';
import { proposeLayoutFormula } from '../proposeLayoutFormula';

/**
 * Propose a calculated container's layout and refresh any output this frontier can publish.
 * @param state - The current Solve.
 * @param id - The dirty container occurrence.
 * @param revision - The current Solve revision.
 */
export function drainContainerEquation(state: State, id: number, revision: number): void {
  const template = state.template[id];
  const local = state.local[id];
  const isCalculated = template.layoutFormulas?.has(local);
  if (isCalculated) proposeLayoutFormula(state, id);
  if (!isCalculated || template.produced[local]) produceOutput(state, id, revision);
}
