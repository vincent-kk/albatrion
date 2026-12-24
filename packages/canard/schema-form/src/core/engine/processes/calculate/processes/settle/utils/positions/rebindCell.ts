import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';
import { enqueueReaders } from '../queue/enqueueReaders';
import { toggleReader } from './rebindCell/utils/toggleReader';
import { toggleWatch } from './rebindCell/utils/toggleWatch';
import { journalWrite } from '../journal/journalWrite';

/**
 * Rule P1a, R4, `rebind(c, j)`: drop the cell's `watch` registrations at levels above j and its `ext` registration at
 * its old target, resolve its address again from level j (o_i = items(I_i)[k_i], then the names π_i inside o_i), store
 * the new chain (I_2..I_m, q), register at the new arrays and target, and queue the cell. A cell that reads an array's
 * trimmed output (`trims`) is a reader of the last array too. Level 0 is a cell just
 * created: nothing is bound yet and level 1 registers too. Every change is journaled.
 * @param state - The state; changes `watch`, `extReaders`, `chain` and the queue.
 * @param cell - A position cell occurrence.
 * @param innerIndex - The lowest level whose membership changed, 0..m.
 */
export function rebindCell(state: State, cell: number, innerIndex: number): void {
  const address = state.template[cell].position[state.local[cell]]!;
  const { positions, steps } = address;
  const positionCount = positions.length;
  const first = state.instanceMap[cell][address.array];
  const old = state.chain[cell] ?? new Array<number>(positionCount).fill(-1);
  const counts = state.instrument?.positions;
  const mark = state.journalKind.length;
  for (let index = Math.max(innerIndex + 1, 2); index <= positionCount; index++) {
    const array = old[index - 2];
    if (array >= 0) toggleWatch(state, array, positions[index - 1], cell, index, false);
  }
  if (old[positionCount - 1] >= 0) toggleReader(state, old[positionCount - 1], cell, false);
  const readHolder = (chain: readonly number[]) => (positionCount === 1 ? first : chain[positionCount - 2]);
  if (address.trims && state.chain[cell] && readHolder(old) >= 0) toggleReader(state, readHolder(old), cell, false);
  const next = old.slice();
  let array = innerIndex <= 1 ? first : old[innerIndex - 2];
  for (let index = Math.max(innerIndex, 1); index <= positionCount; index++) {
    if (array >= 0 && index > innerIndex) toggleWatch(state, array, positions[index - 1], cell, index, true);
    const item = array >= 0 ? state.items[array]?.[positions[index - 1]] : undefined;
    if (counts && array >= 0) (counts.arraySteps++, (counts.stringSteps += steps[index - 1].length));
    array = next[index - 1] = item === undefined ? -1 : descend(state, item, steps[index - 1]);
  }
  journalWrite(state, state.chain, cell, state.chain[cell]);
  state.chain[cell] = next;
  if (next[positionCount - 1] >= 0) toggleReader(state, next[positionCount - 1], cell, true);
  if (address.trims && readHolder(next) >= 0) toggleReader(state, readHolder(next), cell, true);
  if (counts) (counts.rebinds++, (counts.rebindJournal += state.journalKind.length - mark));
  enqueue(state, cell);
  // A value an array holds without a field leaves the cell as it is, so its readers are queued here.
  if (next[positionCount - 1] !== old[positionCount - 1]) enqueueReaders(state, cell);
}

/** The occurrence at the names `pi` inside the item instance `item`, -1 when one is not declared there. */
function descend(state: State, item: number, pi: readonly string[]): number {
  const template = state.template[item];
  let at = state.local[item];
  for (let piIndex = 0; piIndex < pi.length && at >= 0; piIndex++) at = template.childByKey[at]?.get(pi[piIndex])?.[0] ?? -1;
  return at < 0 ? -1 : state.instanceMap[item][at];
}
