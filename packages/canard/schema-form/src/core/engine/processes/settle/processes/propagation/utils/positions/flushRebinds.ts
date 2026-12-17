import type { Form } from '../../../../structures/state/types/form';
import { rebindCell } from './rebindCell';

/**
 * Rule P1a, R4, the flush: after every membership assignment of an input phase and before propagation starts, rebind
 * each cell of the dirty list from its lowest changed level and clear its mark. Called at the entry of `propagate`;
 * an empty list costs one length read.
 * @param form - The form; empties `rebinds` and resets each listed cell's `rebindLevel` to Infinity.
 */
export function flushRebinds(form: Form): void {
  const list = form.rebinds;
  for (let listIndex = 0; listIndex < list.length; listIndex++) {
    const cell = list[listIndex];
    rebindCell(form, cell, form.rebindLevel[cell]);
    form.rebindLevel[cell] = Infinity;
  }
  list.length = 0;
}
