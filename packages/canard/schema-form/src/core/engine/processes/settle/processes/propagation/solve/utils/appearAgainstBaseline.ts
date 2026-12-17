import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { enqueue } from '../../utils/queue/enqueue';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Marks the fields that appear in this operation against the baseline x0 (MODEL 345, 84). Flips carried from an
 * operation whose checkpoint was diagnostic are judged against x0: a field live now and not live in x0 appears in
 * this operation unless it already did.
 * Journals `appearedAt`, adds default candidates to `appeared`, and for a derived field forces its next evaluation
 * (`forcedAt`) and queues it.
 * @param form - The mounted form; its carried `flipped` list, `wasLive` and `baseFlipAt` are read.
 */
export function appearAgainstBaseline(form: Form) {
  const op = form.operation;
  for (const id of form.flipped) {
    if (
      form.baseFlipAt[id] === op ||
      !form.live[id] ||
      form.wasLive[id] ||
      form.appearedAt[id] === op
    )
      continue;
    journalWrite(form, form.appearedAt, id, form.appearedAt[id]);
    form.appearedAt[id] = op;
    const graph = form.template[id];
    const local = form.local[id];
    if (graph.defaultFields?.has(local)) form.appeared.push(id);
    if (form.kind[id] === LEAF && graph.formula[local]) {
      form.forcedAt[id] = form.revision;
      enqueue(form, id);
    }
  }
}
