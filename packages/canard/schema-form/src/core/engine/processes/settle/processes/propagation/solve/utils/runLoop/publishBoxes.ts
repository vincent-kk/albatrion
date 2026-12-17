import type { Form } from '../../../../../structures/state/types/form';
import { enqueue } from '../../../utils/queue/enqueue';
import { enqueueReaders } from '../../../utils/queue/enqueueReaders';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';

/**
 * Settles the produced containers after a loop run (MODEL 140 with the key-order sentence: a container keeps its earlier
 * output object when the rebuilt one is the same by `isSameOutput`). A changed container is stamped, its readers are
 * queued, and a produced parent container is queued.
 * @param form - The mounted form; writes `solved` of the unchanged containers and `changedAt` of the changed ones.
 * @param boxes - The component's produced containers, already rebuilt.
 * @param boxBefore - Each container's `solved` when the run started, by index of `boxes`.
 * @param rev - The revision of the run.
 */
export function publishBoxes(
  form: Form,
  boxes: number[],
  boxBefore: unknown[],
  rev: number,
) {
  for (let boxeIndex = 0; boxeIndex < boxes.length; boxeIndex++) {
    const id = boxes[boxeIndex];
    const out = form.solved[id];
    const was = boxBefore[boxeIndex];
    if (out === undefined ? was === undefined : isSameOutput(was, out)) {
      form.solved[id] = was;
      continue;
    }
    form.changedAt[id] = rev;
    if (form.instrument) form.instrument.producedChanges++;
    enqueueReaders(form, id);
    const up = form.parent[id];
    if (up >= 0 && form.template[up].produced[form.local[up]]) enqueue(form, up);
  }
}
