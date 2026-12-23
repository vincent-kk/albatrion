import type { State } from '../../../../../structures/state/types/state';
import { journalWrite } from '../../../utils/journal/journalWrite';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { readCell } from './readCell';

/**
 * Read the value at a position again and queue the cell's readers when it changed. A cell is no field: it joins no change
 * list and no commit.
 * @param state - The state; journals `solved`.
 * @param cell - A position cell whose target or resolution changed.
 */
export function settleCell(state: State, cell: number): void {
  const value = readCell(state, cell);
  if (state.instrument?.positions) state.instrument.positions.cellEvaluations++;
  if (Object.is(state.solved[cell], value)) return;
  journalWrite(state, state.solved, cell, state.solved[cell]);
  state.solved[cell] = value;
  enqueueReaders(state, cell);
}
