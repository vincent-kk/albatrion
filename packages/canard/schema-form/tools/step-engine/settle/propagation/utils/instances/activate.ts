import { LEAF, SELECTION } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import type { Graph } from '../../types/graph';
import { enqueue } from '../queue/enqueue';

/**
 * Mark every derived occurrence of a new instance stale and queue it, so each formula, flag and gate evaluates in
 * the next propagation.
 *
 * @param form - the mounted form; reads load state, writes `initialHeld` and `forcedAt` and enqueues occurrences.
 * @param T - the template the instance was made from.
 * @param map - the instance's map from template local index to occurrence id, as returned by `instantiate`.
 */
export function activate(form: Form, T: Graph, map: number[]) {
  for (let i = 0; i < T.count; i++) {
    if (!T.formula[i] && T.kind[i] !== SELECTION) continue;
    const id = map[i];
    if (
      form.loading &&
      !form.injections?.writeAncestry &&
      T.kind[i] === LEAF &&
      form.readAccepted[id](form, id, form.stored[form.slot[id]]) !== undefined
    )
      form.initialHeld[id] = true;
    form.forcedAt[id] = form.revision;
    enqueue(form, id);
  }
}
