import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';
import { requireOutputs } from '../outputs/requireOutputs';
import { enqueue } from '../queue/enqueue';
import { hasReaders } from '../queue/hasReaders';
import { toggleReader } from '../readers/toggleReader';
import { readsOutputAt } from './readsOutputAt';
import { toggleWatch } from './rebindCell/utils/toggleWatch';
import { walkCell } from './walkCell';

/**
 * Register a position cell along the way its address takes now. Each list on it tells the cell when another row stands at
 * the position. What shows is told by the last place alone, and by a list whose output can leave that row out: a change
 * above that reaches the value there reaches the place too. The cell is then queued to be read again.
 * @param state - The state; changes `watch`, `cellReaders`, `chain` and the queue, journaled.
 * @param cell - A position cell occurrence.
 */
export function rebindCell(state: State, cell: number): void {
  const old = state.chain[cell] ?? [];
  const { way, path } = walkCell(state, cell);
  const address = state.template[cell].position[state.local[cell]]!;
  const toggle = (places: readonly number[], index: number, isOn: boolean) => {
    const at = state.slot[places[index]];
    const step = path[index];
    if (typeof step === 'number') toggleWatch(state, at, step, cell, isOn);
    if (!readsOutputAt(index, places.length, address)) return;
    if (isOn && hasReaders(state, cell)) requireOutputs(state, at);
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
