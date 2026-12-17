import {
  ARRAY_VERB_CLEAR,
} from '@/schema-form/core/engine/processes/settle/processes/propagation/operation/constants/arrayVerb';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { editTerminalList } from '../writes/editTerminalList';
import { write } from './write';

/**
 * Clear a list field. MODEL 86: "A `clear` at zero extent keeps the value"; an item slot ends "when a live array is
 * cleared". At a branch array, a clear with items is one operation installing the empty list as the array's own
 * source (every item leaves with what it owns, its original included even where a default fills the place again,
 * as the product's endsArraySlots does, operation.ts:601-608); at zero extent nothing happens. At a terminal field the list verb
 * rule of `editTerminalList` applies.
 * @param form - The mounted form; resets `form.verbRefusal`, which a refused verb sets again.
 * @param id - A live array occurrence, or a terminal field that accepts arrays.
 * @throws "unsupported: ..." via refuseUnsupported at a terminal field that is not live, is a virtual group or
 * accepts `object` kinds.
 */
export function clearItems(form: Form, id: number) {
  form.verbRefusal = null;
  if (form.kind[id] !== ARRAY)
    return editTerminalList(form, id, ARRAY_VERB_CLEAR, (list) =>
      list.length ? [] : undefined,
    );
  if (readExtent(form, id) === 0) return;
  form.clearing = true;
  try {
    write(form, id, []);
  } finally {
    form.clearing = false;
  }
}
