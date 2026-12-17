import { copyTwin, refreshTwin } from '../../commit';
import { ARRAY, OBJECT, VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { readGroupValue } from '../../../../structures/state/utils/readings/readGroupValue';

/**
 * Publish the whole solved state after a form's first operation (MODEL 84: a field appears relative to the
 * operation's appearance baseline, and nothing is live before the first operation, so every live field arrives): nothing was published before it, so the commit, which rebuilds only what changed, leaves a container whose
 * source the operation left equal to the allocated one (an empty root array or object) unbuilt. Every live container
 * the commit of this operation did not build (`builtAt` is not the operation's stamp) has its output built, children first (a container that keeps a twin builds it in full and publishes a copy), every field
 * publishes its solved value, and a live virtual group its group value.
 * @param form - The form after its first operation's commit; sets `solved` and `twin` of live containers and every
 *   `published`.
 */
export function publishSolved(form: Form) {
  for (let id = form.stored.length - 1; id >= 0; id--)
    if ((form.kind[id] === OBJECT || form.kind[id] === ARRAY) && form.live[id] && form.builtAt[id] !== form.operation) {
      refreshTwin(form, id, null);
      const twin = form.twin[id];
      form.solved[id] = twin === null ? buildOutput(form, id) : copyTwin(twin);
    }
  for (let id = 0; id < form.stored.length; id++)
    form.published[id] = form.solved[id];
  for (let id = 0; id < form.stored.length; id++)
    if (form.kind[id] === VIRTUAL && form.live[id])
      form.published[id] = readGroupValue(form, id);
}
