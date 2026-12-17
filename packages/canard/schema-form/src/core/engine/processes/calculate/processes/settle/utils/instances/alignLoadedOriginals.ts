import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';
import { readOriginal } from '../../../../structures/state/utils/readings/readOriginal';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';

/**
 * Align every item of a subtree with the load data by position, as a form's first operation that is not a load
 * leaves it: the product keeps the alignment unchanged at the first publication (alignWrittenArrayOrigins.ts:25), so an
 * item at index i reads the load data's item i at its address (readMountedLoadOriginal.ts:31-34), whatever created it
 * in that operation (a whole write, a push, an insert). Outer items are aligned before the items inside them, so an
 * inner item reads its portion below the original its outer item has just taken. Each change is journaled.
 * @param form - The form at the end of its first operation; writes `original` of every item root in the subtree.
 * @param id - The occurrence whose subtree is aligned; the root (0) for the whole form.
 */
export function alignLoadedOriginals(form: Form, id: number): void {
  if (form.kind[id] === ARRAY) {
    if (form.template[id].template[form.local[id]] === null) return;
    const data = readOriginal(form, id);
    for (const [index, item] of form.items[id]!.entries()) {
      journalWrite(form, form.original, item, form.original[item]);
      form.original[item] = copyLoadData(Array.isArray(data) ? data[index] : undefined);
      alignLoadedOriginals(form, item);
    }
    return;
  }
  if (form.kind[id] !== OBJECT) return;
  const instanceMap = form.instanceMap[id];
  for (const child of form.template[id].children[form.local[id]]) alignLoadedOriginals(form, instanceMap[child]);
}
