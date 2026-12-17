import type { Form } from '../../../../structures/state/types/form';

/**
 * Rule P1a, R4: record that a position cell's membership changed at `level` (`pending(c) := min(pending(c), level)`),
 * listing the cell in the dirty list the first time; the flush at the entry of `propagate` rebinds it.
 * @param form - The form; lowers `rebindLevel` of the cell and may append it to `rebinds`.
 * @param cell - A position cell occurrence.
 * @param level - The level whose array position changed occupant, 1..m; 0 for a cell just created (nothing bound).
 */
export function markRebind(form: Form, cell: number, level: number): void {
  const was = form.rebindLevel[cell];
  if (level >= was) return;
  if (was === Infinity) form.rebinds.push(cell);
  form.rebindLevel[cell] = level;
}
