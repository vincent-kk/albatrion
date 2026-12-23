import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';

/**
 * Read the value at a position an expression addresses: what the output places for the cell's target, undefined when
 * the address did not resolve or its first array is not live. A changed value queues the cell's readers. A cell is no
 * field: it joins no change list and no commit.
 * @param state - The state; journals `solved`.
 * @param cell - A position cell whose target or resolution changed.
 */
export function settleCell(state: State, cell: number): void {
  const address = state.template[cell].position[state.local[cell]]!;
  const target = state.chain[cell]?.[address.positions.length - 1] ?? -1;
  const isReachable =
    target >= 0 && state.live[state.instanceMap[cell][address.array]];
  const value = isReachable
    ? state.placeChild[target](state, target)
    : undefined;
  if (state.instrument?.positions) state.instrument.positions.cellEvaluations++;
  if (Object.is(state.solved[cell], value)) return;
  journalWrite(state, state.solved, cell, state.solved[cell]);
  state.solved[cell] = value;
  enqueueReaders(state, cell);
}
