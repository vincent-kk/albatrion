import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { setLeaf } from '../../cells/setLeaf';
import { enqueue } from '../../queue/enqueue';
import { readAccepted } from '../../readings/readAccepted';

/**
 * Update a leaf's read value after its liveness flipped (MODEL 123, `out(p)` is ⊥ when `p` is not live; MODEL 203, a
 * derived field is evaluated again): a departing leaf reads ⊥; an appearing derived leaf is forced and queued; any
 * other live leaf reads its stored source, and a derived one is queued.
 * @param form - The mounted form. Writes the leaf through `setLeaf`; stamps `forcedAt`; queues through `enqueue`.
 * @param id - The leaf's occurrence id.
 * @param T - The template graph that declares the leaf.
 * @param l - The leaf's local index in `T`.
 * @param on - The leaf's new liveness.
 * @param appears - Whether the leaf appears (`admitLive`).
 */
export function rereadLeaf(
  form: Form,
  id: number,
  T: Graph,
  l: number,
  on: boolean,
  appears: boolean,
) {
  if (!on) setLeaf(form, id, undefined);
  else if (T.formula[l]) {
    if (appears) form.forcedAt[id] = form.revision;
    else setLeaf(form, id, readAccepted(form, id, form.stored[form.slot[id]]));
    enqueue(form, id);
  } else setLeaf(form, id, readAccepted(form, id, form.stored[form.slot[id]]));
}
