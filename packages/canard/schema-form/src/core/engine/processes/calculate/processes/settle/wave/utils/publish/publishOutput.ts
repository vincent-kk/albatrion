import type { State } from '../../../../../structures/state/types/state';
import { buildOutput } from '../../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';

/**
 * Build a container's output again and queue its readers when it differs.
 * @param state - The state; journals `solved`.
 * @param id - An object or array occurrence some expression reads, or one inside such a container.
 * @returns The parent whose kept output follows the change, or -1 when nothing above follows it.
 */
export function publishOutput(state: State, id: number): number {
  const next = state.live[id] ? buildOutput(state, id) : undefined;
  const current = state.solved[id];
  if (next === undefined ? current === undefined : isSameOutput(current, next))
    return -1;
  journalWrite(state, state.solved, id, current);
  state.solved[id] = next;
  if (state.instrument) state.instrument.producedChanges++;
  enqueueReaders(state, id);
  const up = state.parent[id];
  return up >= 0 && state.template[up].produced[state.local[up]] ? up : -1;
}
