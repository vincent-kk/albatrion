import { commit } from '../../../commit';
import { ARRAY, LEAF, OBJECT } from '../../../constants/occurrenceKinds';
import type { Form } from '../../../types/form';
import { markChanged } from '../../../utils/cells/markChanged';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { createContainers } from '../../../utils/install/createContainers';
import { installInitial } from '../../../utils/instances/installInitial';
import { reliveItems } from '../../../utils/presence/reliveItems';
import { enqueue } from '../../../utils/queue/enqueue';
import { markRuleTouched } from '../../../utils/queue/markRuleTouched';
import { readAccepted } from '../../../utils/readings/readAccepted';
import { readOriginal } from '../../../utils/readings/readOriginal';
import { settle } from '../settle';

/**
 * Reset a subtree: load the target's original data into its scope as one operation that is settled and committed;
 * every live field there appears. Nothing happens when `id` is not live.
 * @param form - The mounted form; its journal, error and change lists are reset for the operation, and `form.loading`
 * holds for its duration.
 * @param id - The occurrence whose subtree is reset; the root (0) resets the whole form.
 */
export function resetSubtree(form: Form, id: number) {
  if (!form.live[id]) return;
  const scope: number[] = [];
  // The scope is collected after the load, so it holds the items the original data recreated.
  const collect = (x: number) => {
    scope.push(x);
    if (form.kind[x] === ARRAY) {
      if (form.tmpl[x].template[form.local[x]] !== null)
        for (const item of form.items[x]!) collect(item);
      return;
    }
    if (form.kind[x] !== OBJECT) return;
    const m = form.inst[x];
    for (const c of form.tmpl[x].children[form.local[x]]) collect(m[c]);
  };
  form.operation++;
  form.revision++;
  form.changed.length = 0;
  form.supplied.clear();
  form.error = null;
  form.journal.length = 0;
  form.loading = true;
  const op = form.operation;
  createContainers(form, id);
  installInitial(form, id, readOriginal(form, id));
  reliveItems(form, id);
  collect(id);
  form.installMark = form.journal.length;
  for (const x of scope) {
    if (!form.live[x]) continue;
    const T = form.tmpl[x];
    const l = form.local[x];
    // A recreated item already appeared in reliveItems.
    if (form.appearedAt[x] !== op) {
      form.appearedAt[x] = op;
      form.appeared.push(x);
    }
    if (T.inject[l] !== null) {
      form.seenLive[x] = false;
      markRuleTouched(form, x);
    }
    if (form.kind[x] !== LEAF) {
      markChanged(form, x);
      continue;
    }
    if (T.formula[l]) {
      form.initialHeld[x] =
        readAccepted(form, x, form.stored[form.slot[x]]) !== undefined;
      form.forcedAt[x] = form.revision;
      enqueue(form, x);
    } else setLeaf(form, x, readAccepted(form, x, form.stored[form.slot[x]]));
  }
  settle(form);
  commit(form);
  for (const x of scope) form.initialHeld[x] = false;
  form.loading = false;
  form.protectedSlots.clear();
}
