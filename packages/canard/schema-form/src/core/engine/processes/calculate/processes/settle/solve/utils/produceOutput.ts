import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../../utils/queue/enqueue';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Produces a container's output during Solve. A structural change journals `solved` and `changedAt`, then reaches
 * its readers and, when the parent is produced, queues the parent.
 * @param state - The mounted state.
 * @param id - An object or array occurrence taken off the queue.
 * @param rev - The current revision, stamped on `changedAt` when the output changed.
 */
export function produceOutput(state: State, id: number, rev: number) {
  const out = state.live[id] ? buildOutput(state, id) : undefined;
  const cur = state.solved[id];
  if (out === undefined ? cur === undefined : isSameOutput(cur, out)) return;
  journalWrite(state, state.solved, id, cur);
  journalWrite(state, state.changedAt, id, state.changedAt[id]);
  state.solved[id] = out;
  state.changedAt[id] = rev;
  if (state.instrument) state.instrument.producedChanges++;
  enqueueReaders(state, id);
  const up = state.parent[id];
  if (up >= 0 && state.template[up].produced[state.local[up]]) enqueue(state, up);
}
