import { ARRAY, LEAF, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { installTwinChildren } from './installTwinChildren';

/**
 * Install the supplied portions named by another type's layout at the same address.
 * @param form - The mounted form and operation journal.
 * @param id - The occurrence receiving the input.
 * @param value - The supplied portion.
 */
export function installAlternateLayouts(form: Form, id: number, value: unknown): void {
  const kind = form.kind[id];
  const array = kind === ARRAY ? -1 : findLayoutTwin(form, id, ARRAY);
  if (array >= 0 && (Array.isArray(value) || form.items[array]?.length)) form.installValue[array](form, array, value, true);
  const object = kind === OBJECT ? -1 : findLayoutTwin(form, id, OBJECT);
  if (object >= 0) installTwinChildren(form, object, value, kind === LEAF && form.live[id]);
}
