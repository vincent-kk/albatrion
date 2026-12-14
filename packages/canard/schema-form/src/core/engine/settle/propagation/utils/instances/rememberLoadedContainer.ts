import { isPlainObject } from '@winglet/common-utils/filter';

import { ARRAY, OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { hasNullContainerSource } from '../readings/hasNullContainerSource';

/**
 * Record the accepted initial container extent for subsequent compound injection writes (MODEL 387, 397).
 * @param form - The form installing its load data.
 * @param id - The occurrence receiving an initial portion.
 * @param value - The possibly rejected input.
 */
export function rememberLoadedContainer(form: Form, id: number, value: unknown): void {
  const state = form.injections!;
  if (state.writeAncestry) return;
  if (hasNullContainerSource(form, id)) form.protectedSlots.add(form.slot[id]);
  if ((form.kind[id] === ARRAY && Array.isArray(value)) || (form.kind[id] === OBJECT && isPlainObject(value)))
    state.loadedContainers.set(id, value);
}
