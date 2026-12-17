import { ARRAY } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { collectSource } from '../../../../structures/state/utils/readings/collectSource';

/**
 * Read the stored value an input compares its emission with (contract `FormEngine.readStored`): the field's collected
 * source with the caller's empty-item value at each empty item inside it (`collectSource`), and that value for an item
 * with no stored value.
 * @param form - The core state.
 * @param id - A live field occurrence.
 * @param emptyItem - The value that stands for an item with no stored value.
 * @returns The stored value.
 */
export function readStoredItem(form: Form, id: number, emptyItem: unknown): unknown {
  const stored = collectSource(form, id, emptyItem);
  return stored === undefined && id !== 0 && form.kind[form.parent[id]] === ARRAY ? emptyItem : stored;
}
