import { UNDO } from '../../../../constants/journalKinds';
import type { Form } from '../../../../types/form';
import type { Graph } from '../../../../types/graph';
import { journalCall } from '../../../journal/journalCall';

/**
 * Register the formulas of a new instance as readers of the enclosing occurrences they read (MODEL line 212: `b` reads
 * `a`), in `extReaders` of each external read; each registration is journaled so an abort removes it.
 * @param form - The form; adds to `extReaders` (creating a set on the first reader) and appends one journal entry per
 *   registration.
 * @param T - The instantiated template.
 * @param map - The instance map `instantiate` built: local index to occurrence id, externals after `T.count`.
 * @param base - The occurrence id of the instance's local index 0.
 */
export function registerExternalReaders(form: Form, T: Graph, map: number[], base: number): void {
  const c = T.count;
  for (let i = 0; i < c; i++) {
    if (!T.formula[i]) continue;
    const reads = T.reads[i];
    for (let j = 0; j < reads.length; j++)
      if (reads[j] >= c) {
        const set = (form.extReaders[map[reads[j]]] ??= new Set());
        set.add(base + i);
        journalCall(form, UNDO, () => set.delete(base + i));
      }
  }
}
