import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Check eligibility of derived and presentation rules at their evaluation point.
 * @param state - The active Solve.
 * @param id - The queued conditional rule with a compiled attachment.
 * @returns Whether this occurrence's rule is attached.
 */
export function isSelectedRule(state: State, id: number): boolean {
  if (state.kind[id] === LEAF) return hasActiveFormula(state, id);
  const graph = state.template[id];
  const local = state.local[id];
  const owner = findLiveTwin(state, state.instanceMap[id][graph.owner[local]]);
  return (
    owner >= 0 &&
    readSelection(state, owner)?.flagCells.includes(local) === true
  );
}
