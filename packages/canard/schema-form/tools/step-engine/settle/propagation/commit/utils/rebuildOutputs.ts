import type { Form } from '../../types/form';
import { buildOutput } from '../../utils/readings/buildOutput';
import { isSameOutput } from '../../utils/values/isSameOutput';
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
 * drained container's `kids`; reads `live`, `published` and the produced marks; sets `solved` and `twin` of each live
 * listed container.
 * @param notify - The occurrences to publish; this function appends to it.
 */
export function rebuildOutputs(form: Form, notify: number[]) {
  const buckets = form.buckets;
  for (let d = buckets.length - 1; d >= 0; d--) {
    const bucket = buckets[d];
    if (bucket === undefined) continue;
    for (let i = 0; i < bucket.length; i++) {
      const id = bucket[i];
      if (form.live[id] && form.diagnostic && form.graph.hasRecursiveLayout) {
        form.solved[id] = buildDiagnosticContainer(form, id);
      } else if (form.live[id]) {
        const t = refreshTwin(form, id, form.kids[id]);
        if (typeof t === 'boolean') {
          if (t) form.solved[id] = copyTwin(form.twin[id]!);
        } else {
          const out = t ?? buildOutput(form, id);
          if (!isSameOutput(form.solved[id], out)) form.solved[id] = t === null ? out : copyTwin(t);
        }
        if (
          form.tmpl[id].produced[form.local[id]] &&
          form.solved[id] !== form.published[id] &&
          isSameOutput(form.published[id], form.solved[id])
        )
          form.solved[id] = form.published[id];
      }
      if (form.published[id] !== form.solved[id]) notify.push(id);
      form.kids[id].length = 0;
    }
    bucket.length = 0;
  }
}
