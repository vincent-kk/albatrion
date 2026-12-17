import type { State } from '../../../../../structures/state/types/state';

/**
 * Hold the source of preceding originals while a load or reset installs its data.
 * @param state - The committed state before the next load.
 */
export function savePreviousOriginals(state: State): void {
  if (!state.graph.contractGates) return;
  state.previousOriginals = { loadData: state.loadData, items: new Map() };
}
