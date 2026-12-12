import type { Form } from '../../types/form';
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
 * @param j - The lowest level whose membership changed, 0..m.
 */
export function rebindCell(form: Form, cell: number, j: number): void {
  const address = form.tmpl[cell].position[form.local[cell]]!;
  const { positions, steps } = address;
  const m = positions.length;
  const first = form.inst[cell][address.array];
  const old = form.chain[cell] ?? new Array<number>(m).fill(-1);
  const counts = form.instrument?.positions;
  const mark = form.journalKind.length;
  for (let i = j + 1; i <= m; i++) {
    const array = i === 1 ? first : old[i - 2];
    if (array >= 0) toggleWatch(form, array, positions[i - 1], cell, i, false);
  }
  if (old[m - 1] >= 0) toggleReader(form, old[m - 1], cell, false);
  const next = old.slice();
  let array = j <= 1 ? first : old[j - 2];
  for (let i = Math.max(j, 1); i <= m; i++) {
    if (array >= 0 && i > j) toggleWatch(form, array, positions[i - 1], cell, i, true);
    const item = array >= 0 ? form.items[array]?.[positions[i - 1]] : undefined;
    if (counts && array >= 0) (counts.arraySteps++, (counts.stringSteps += steps[i - 1].length));
    array = next[i - 1] = item === undefined ? -1 : descend(form, item, steps[i - 1]);
  }
  journalWrite(form, form.chain, cell, form.chain[cell]);
  form.chain[cell] = next;
  if (next[m - 1] >= 0) toggleReader(form, next[m - 1], cell, true);
  if (counts) (counts.rebinds++, (counts.rebindJournal += form.journalKind.length - mark));
  enqueue(form, cell);
}

/** The occurrence at the names `pi` inside the item instance `item`, -1 when one is not declared there. */
function descend(form: Form, item: number, pi: readonly string[]): number {
  const T = form.tmpl[item];
  let at = form.local[item];
  for (let s = 0; s < pi.length && at >= 0; s++) at = T.childByKey[at]?.get(pi[s])?.[0] ?? -1;
  return at < 0 ? -1 : form.inst[item][at];
}
