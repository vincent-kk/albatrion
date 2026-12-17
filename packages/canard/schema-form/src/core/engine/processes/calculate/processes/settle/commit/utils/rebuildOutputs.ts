import type { Form } from '../../../../structures/state/types/form';
import { buildOutput } from '../../../../structures/state/utils/readings/buildOutput';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { buildDiagnosticContainer } from './buildDiagnosticContainer';
import { copyTwin } from './copyTwin';
import { refreshTwin } from './refreshTwin';

/**
 * Rebuild the output of every listed container, deepest first (MODEL 123: `out(p)` is the one definition of a
 * container's output; the kept object stands only when it equals `out(p)`), and append each container whose output
 * object differs from its published one to `notify`. A container that keeps a twin brings it to `out(p)` from the kids
 * that changed (`refreshTwin`) and publishes a copy of it; any other is built with `buildOutput`. A produced container
 * whose output equals its published one keeps the published object.
 * @param form - The mounted form at commit. Drains `buckets` (filled by `listRebuilds`), emptying each bucket and each
 * drained container's `childOccurrences`; reads `live`, `published` and the produced marks; sets `solved` and `twin` of each live
 * listed container.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(form: Form, notify: number[]) {
  const buckets = form.buckets;
  for (let index = buckets.length - 1; index >= 0; index--) {
    const bucket = buckets[index];
    if (bucket === undefined) continue;
    for (let bucketIndex = 0; bucketIndex < bucket.length; bucketIndex++) {
      const id = bucket[bucketIndex];
      if (form.live[id] && form.diagnostic && form.graph.hasRecursiveLayout) {
        form.solved[id] = buildDiagnosticContainer(form, id);
      } else if (form.live[id]) {
        const twin = refreshTwin(form, id, form.childOccurrences[id]);
        if (typeof twin === 'boolean') {
          if (twin) form.solved[id] = copyTwin(form.twin[id]!);
        } else {
          const out = twin ?? buildOutput(form, id);
          if (!isSameOutput(form.solved[id], out)) form.solved[id] = twin === null ? out : copyTwin(twin);
        }
        if (
          form.template[id].produced[form.local[id]] &&
          form.solved[id] !== form.published[id] &&
          isSameOutput(form.published[id], form.solved[id])
        )
          form.solved[id] = form.published[id];
      }
      if (form.published[id] !== form.solved[id]) notify.push(id);
      form.childOccurrences[id].length = 0;
    }
    bucket.length = 0;
  }
}
