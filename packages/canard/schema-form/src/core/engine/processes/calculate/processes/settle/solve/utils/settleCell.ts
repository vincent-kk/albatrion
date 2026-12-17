import type { State } from '../../../../structures/state/types/state';
import { enqueueReaders } from '../../utils/queue/enqueueReaders';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Rule P1a, R1, R2, R5: the position cell's own branch of `propagate`. Its value is what the output places for its
 * target q (`placeChild`), ⊥ (undefined) when the chain did not resolve or its first array is not live; a value the
 * leaf sameness test finds different replaces the stored one and queues the cell's readers. A cell is not a field:
 * no change list, commit, notification, loop report, budget or load protection.
 * @param state - The state; journals `verifiedAt` and, on a change, `solved` and `changedAt`.
 * @param cell - A position cell taken off the queue.
 * @param rev - The current revision.
 */
export function settleCell(state: State, cell: number, rev: number): void {
  const address = state.template[cell].position[state.local[cell]]!;
  const chainLink = state.chain[cell]?.[address.positions.length - 1] ?? -1;
  const value = chainLink >= 0 && state.live[state.instanceMap[cell][address.array]] ? state.placeChild[chainLink](state, chainLink) : undefined;
  if (state.instrument?.positions) state.instrument.positions.cellEvaluations++;
  journalWrite(state, state.verifiedAt, cell, state.verifiedAt[cell]);
  state.verifiedAt[cell] = rev;
  if (Object.is(state.solved[cell], value)) return;
  journalWrite(state, state.solved, cell, state.solved[cell]);
  journalWrite(state, state.changedAt, cell, state.changedAt[cell]);
  state.solved[cell] = value;
  state.changedAt[cell] = rev;
  enqueueReaders(state, cell);
}
