import type { State } from '../../../../structures/state/types/state';
import { reliveSourceChildren } from './reliveSourceChildren';
import { drainReachedEquations } from './drainReachedEquations';
import { flushLayoutProposals } from './flushLayoutProposals';

/**
 * Settle dirty equations and admit each completed recursive frontier (MODEL 304–306).
 * @param state - The mounted state with its propagation queue filled.
 */
export function propagate(state: State) {
  if (state.injections) state.injections.extentChanges = undefined;
  do {
    if (state.graph.hasSourceDependentLayout) reliveSourceChildren(state);
    drainReachedEquations(state);
  } while (state.injections?.layoutProposals?.size && flushLayoutProposals(state));
}
