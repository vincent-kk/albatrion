import { ARRAY, LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { installArray } from './installValue/installArray';
import { installLeaf } from './installValue/installLeaf';
import { installObjectValue } from './installValue/installObjectValue';

/**
 * Install a supplied source in a fixed storage layout and its declared portions.
 * @param form - The working form and operation journal.
 * @param id - The receiving occurrence.
 * @param value - The supplied value, or undefined for a clear.
 * @param whole - Whether the receiving field is supplied with a whole write.
 */
export function installValue(form: Form, id: number, value: unknown, whole: boolean): void {
  if (value !== undefined) form.supplied.add(form.slot[id]);
  const kind = form.kind[id];
  if (kind === LEAF) return installLeaf(form, id, value, whole && form.formulaAt[id] !== null);
  if (kind === ARRAY) return installArray(form, id, value, whole);
  installObjectValue(form, id, value, whole, false);
}
