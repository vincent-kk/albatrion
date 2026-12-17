import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';

/**
 * List every container whose output the commit rebuilds (MODEL 123, 140, `out(p)` composes a branch from its
 * children): a changed container and each ancestor of a changed occurrence, once per operation, by containment depth.
 * Each listed container also gains the occurrences through which the walk reached it (`childOccurrences`): a changed
 * container itself, a changed occurrence under its parent, and each container the walk leaves under its parent, every
 * (container, child) pair once per commit, also when the container is already listed.
 * @param form - The mounted form at commit. Reads `kind`, `parent` and `depth`; stamps `builtAt` with `op`, appends
 * each listed container to `buckets[depth]` and each child to its container's `childOccurrences` list (emptied by
 * `rebuildOutputs`).
 * @param changed - The occurrences the operation changed (`form.changed`, each once).
 * @param count - The number of entries of `changed` to read.
 * @param op - The committing operation's stamp.
 */
export function listRebuilds(
  form: Form,
  changed: readonly number[],
  count: number,
  op: number,
) {
  const buckets = form.buckets;
  const childOccurrences = form.childOccurrences;
  for (let index = 0; index < count; index++) {
    const id = changed[index];
    let up =
      form.kind[id] === OBJECT || form.kind[id] === ARRAY
        ? id
        : form.parent[id];
    if (up >= 0) (childOccurrences[up] ??= []).push(id);
    while (up >= 0 && form.builtAt[up] !== op) {
      form.builtAt[up] = op;
      (buckets[form.depth[up]] ??= []).push(up);
      const next = form.parent[up];
      if (next >= 0) (childOccurrences[next] ??= []).push(up);
      up = next;
    }
  }
}
