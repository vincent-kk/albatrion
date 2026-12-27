import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { enqueue } from '../queue/enqueue';
import { toggleReader } from '../readers/toggleReader';
import { toggleWatch } from './rebindCell/utils/toggleWatch';
import { walkCell } from './walkCell';

/**
 * Register a position cell at every place its address passes now: a list tells it when another row stands at the
 * position, any other place when what it shows changes. The cell is then queued to be read again.
 * @param state - The state; changes `watch`, `extReaders`, `chain` and the queue, journaled.
 * @param cell - A position cell occurrence.
 */
export function rebindCell(state: State, cell: number): void {
  const old = state.chain[cell] ?? [];
  const { way, path } = walkCell(state, cell);
  const { trims } = state.template[cell].position[state.local[cell]]!;
  const toggle = (places: readonly number[], index: number, isOn: boolean) => {
    const at = state.slot[places[index]];
    const step = path[index];
    if (typeof step === 'number') toggleWatch(state, at, step, cell, isOn);
    if (typeof step !== 'number' || index === places.length - 1 || trims)
      toggleReader(state, at, cell, isOn);
  };
  let from = 0;
  while (from < old.length - 1 && from < way.length - 1 && old[from] === way[from]) from++;
  for (let index = from; index < old.length; index++) toggle(old, index, false);
  for (let index = from; index < way.length; index++) toggle(way, index, true);
  journalWrite(state, 'chain', cell);
  state.chain[cell] = way;
  if (state.instrument?.positions) state.instrument.positions.rebinds++;
  enqueue(state, cell);
}
