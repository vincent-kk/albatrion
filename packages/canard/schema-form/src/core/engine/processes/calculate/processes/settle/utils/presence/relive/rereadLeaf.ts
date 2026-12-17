import type { Form } from '../../../../../structures/state/types/form';
import { hasActiveFormula } from '../../../../../structures/state/utils/selections/hasActiveFormula';
import { setLeaf } from '../../cells/setLeaf';
import { enqueue } from '../../queue/enqueue';

/**
 * Update a leaf's read value after its liveness flipped (MODEL 123, `out(p)` is ⊥ when `p` is not live; MODEL 203, a
 * derived field is evaluated again): a departing leaf reads ⊥; an appearing derived leaf is forced and queued; any
 * other live leaf reads its stored source, and a derived one is queued.
 * @param form - The mounted form. Writes the leaf through `setLeaf`; stamps `forcedAt`; queues through `enqueue`.
 * @param id - The leaf's occurrence id.
 * @param on - The leaf's new liveness.
 * @param appears - Whether the leaf appears (`admitLive`).
 */
export function rereadLeaf(
  form: Form,
  id: number,
  on: boolean,
  appears: boolean,
) {
  if (!on) return setLeaf(form, id, undefined);
  const graph = form.template[id];
  const local = form.local[id];
  if (graph.formula[local] && (!graph.selections?.has(local) || hasActiveFormula(form, id))) {
    if (appears) form.forcedAt[id] = form.revision;
    else setLeaf(form, id, form.readAccepted[id](form, id, form.stored[form.slot[id]]));
    enqueue(form, id);
  } else setLeaf(form, id, form.readAccepted[id](form, id, form.stored[form.slot[id]]));
}
