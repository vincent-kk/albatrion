import type { ReadDecision } from '../../../../../../../structures/state/types/readDecision';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * Read the conditions around what the input brought. A fragment counts where the object that holds it stood in the form.
 * @param state - The state after the input was installed; read only.
 * @returns The reader.
 */
export function readAround(state: State): ReadDecision {
  const readHere = (gate: number): unknown => {
    const host = state.template[gate].boundGates?.get(state.local[gate])?.host;
    return host === undefined ||
      findLiveTwin(state, state.instanceMap[gate][host]) >= 0
      ? state.solved[gate]
      : undefined;
  };
  return Object.assign(readHere, { answers: new Map() });
}
