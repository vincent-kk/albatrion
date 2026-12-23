import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';

/**
 * Build a container's output again and queue its readers when it differs.
 * @param state - The state; journals `solved`.
 * @param id - An object or array occurrence some expression reads, or one inside such a container.
 * @returns Whether the output changed.
 */
export function publishOutput(state: State, id: number): boolean {
  const next = state.live[id] ? buildOutput(state, id) : undefined;
  const current = state.solved[id];
  if (next === undefined ? current === undefined : isSameOutput(current, next))
    return false;
  journalWrite(state, state.solved, id, current);
  state.solved[id] = next;
  if (state.instrument) state.instrument.producedChanges++;
  enqueueReaders(state, id);
  return true;
}
