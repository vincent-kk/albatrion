import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from '../queue/enqueue';
import { toggleReader } from './rebindCell/utils/toggleReader';
import { toggleWatch } from './rebindCell/utils/toggleWatch';
import { journalWrite } from '../journal/journalWrite';

/**
 * Rule P1a, R4, `rebind(c, j)`: drop the cell's `watch` registrations at levels above j and its `ext` registration at
 * its old target, resolve its address again from level j (o_i = items(I_i)[k_i], then the names π_i inside o_i), store
 * the new chain (I_2..I_m, q), register at the new arrays and target, and queue the cell. Level 0 is a cell just
 * created: nothing is bound yet and level 1 registers too. Every change is journaled.
 * @param form - The form; changes `watch`, `extReaders`, `chain` and the queue.
 * @param cell - A position cell occurrence.
 * @param innerIndex - The lowest level whose membership changed, 0..m.
 */
export function rebindCell(form: Form, cell: number, innerIndex: number): void {
  const address = form.template[cell].position[form.local[cell]]!;
  const { positions, steps } = address;
  const positionCount = positions.length;
  const first = form.instanceMap[cell][address.array];
  const old = form.chain[cell] ?? new Array<number>(positionCount).fill(-1);
  const counts = form.instrument?.positions;
  const mark = form.journalKind.length;
  for (let index = innerIndex + 1; index <= positionCount; index++) {
    const array = index === 1 ? first : old[index - 2];
    if (array >= 0) toggleWatch(form, array, positions[index - 1], cell, index, false);
  }
  if (old[positionCount - 1] >= 0) toggleReader(form, old[positionCount - 1], cell, false);
  const next = old.slice();
  let array = innerIndex <= 1 ? first : old[innerIndex - 2];
  for (let index = Math.max(innerIndex, 1); index <= positionCount; index++) {
    if (array >= 0 && index > innerIndex) toggleWatch(form, array, positions[index - 1], cell, index, true);
    const item = array >= 0 ? form.items[array]?.[positions[index - 1]] : undefined;
    if (counts && array >= 0) (counts.arraySteps++, (counts.stringSteps += steps[index - 1].length));
    array = next[index - 1] = item === undefined ? -1 : descend(form, item, steps[index - 1]);
  }
  journalWrite(form, form.chain, cell, form.chain[cell]);
  form.chain[cell] = next;
  if (next[positionCount - 1] >= 0) toggleReader(form, next[positionCount - 1], cell, true);
  if (counts) (counts.rebinds++, (counts.rebindJournal += form.journalKind.length - mark));
  enqueue(form, cell);
}

/** The occurrence at the names `pi` inside the item instance `item`, -1 when one is not declared there. */
function descend(form: Form, item: number, pi: readonly string[]): number {
  const template = form.template[item];
  let at = form.local[item];
  for (let piIndex = 0; piIndex < pi.length && at >= 0; piIndex++) at = template.childByKey[at]?.get(pi[piIndex])?.[0] ?? -1;
  return at < 0 ? -1 : form.instanceMap[item][at];
}
