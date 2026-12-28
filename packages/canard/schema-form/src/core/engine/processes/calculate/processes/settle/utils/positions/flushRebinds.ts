import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { enqueue } from '../queue/enqueue';
import {
  type CellMove,
  togglePlaces,
} from './flushRebinds/utils/togglePlaces';
import { walkCell } from './walkCell';

/**
 * Bind each position cell whose lists changed to the way its address takes now, and queue it to be read again.
 * `publishWave` calls it first: after every change of an item list and before an output is published, so no cell reads a
 * former item. Every cell joins its new way before one leaves its old way: an output that some cell reads before and some
 * cell reads after has a reader all along, so it is not built again.
 * @param state - The state; empties `rebinds` and changes `watch`, `cellReaders`, `chain` and the queues, journaled.
 */
export function flushRebinds(state: State): void {
  const moves = Array.from(state.rebinds, (cell) => readMove(state, cell));
  for (const move of moves) joinWay(state, move);
  for (const move of moves) togglePlaces(state, move, false);
  state.rebinds.clear();
}
/** Read the way a cell is bound to and the one its address takes now. */
function readMove(state: State, cell: number): CellMove {
  return { cell, old: state.chain[cell] ?? [], ...walkCell(state, cell) };
}
/** Bind a cell to its new way. It stays registered along the old one. */
function joinWay(state: State, move: CellMove): void {
  togglePlaces(state, move, true);
  journalWrite(state, 'chain', move.cell);
  state.chain[move.cell] = move.way;
  if (state.instrument?.positions) state.instrument.positions.rebinds++;
  enqueue(state, move.cell);
}
