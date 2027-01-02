import type { State } from '../../../../../structures/state/types/state';
import { queueOutput } from '../../../utils/outputs/queueOutput';
import { renewOutput } from './renewOutput';

/**
 * Publish the output of a container for the rules that read it (`renewOutput`).
 * @param state - The state; notes a change for the container around this one.
 * @param id - An object or array occurrence some expression reads, or one inside such a container.
 * @returns Whether the output changed.
 */
export function publishOutput(state: State, id: number): boolean {
  const { parent, work } = state;
  if (!renewOutput(state, id, work.changedPlaces.get(id) ?? null)) return false;
  // An entry for the parent of the root is dropped with the rest of the queue.
  queueOutput(state, parent[id], id);
  if (state.instrument) state.instrument.producedChanges++;
  return true;
}
