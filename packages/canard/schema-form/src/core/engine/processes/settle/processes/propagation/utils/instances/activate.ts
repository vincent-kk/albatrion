import { LEAF, SELECTION } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import type { Graph } from '../../../../structures/graph/types/graph';
import { enqueue } from '../queue/enqueue';

/**
 * Mark every derived occurrence of a new instance stale and queue it, so each formula, flag and gate evaluates in
 * the next propagation.
 *
 * @param form - the mounted form; reads load state, writes `initialHeld` and `forcedAt` and enqueues occurrences.
 * @param graph - the template the instance was made from.
 * @param map - the instance's map from template local index to occurrence id, as returned by `instantiate`.
 */
export function activate(form: Form, graph: Graph, map: number[]) {
  for (let templateOccurrence = 0; templateOccurrence < graph.count; templateOccurrence++) {
    if (!graph.formula[templateOccurrence] && graph.kind[templateOccurrence] !== SELECTION) continue;
    const id = map[templateOccurrence];
    if (
      form.loading &&
      !form.injections?.writeAncestry &&
      graph.kind[templateOccurrence] === LEAF &&
      form.readAccepted[id](form, id, form.stored[form.slot[id]]) !== undefined
    )
      form.initialHeld[id] = true;
    form.forcedAt[id] = form.revision;
    enqueue(form, id);
  }
}
