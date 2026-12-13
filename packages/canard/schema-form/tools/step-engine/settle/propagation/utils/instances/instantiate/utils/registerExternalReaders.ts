import { SELECTION } from '../../../../constants/occurrenceKinds';
import { UNDO } from '../../../../constants/journalKinds';
import type { Form } from '../../../../types/form';
import type { Graph } from '../../../../types/graph';
import { journalCall } from '../../../journal/journalCall';
import { readExternalTargets } from '../../readExternalTargets';

/**
 * Register the formulas of a new instance as readers of the enclosing occurrences they read (MODEL line 212: `b` reads
 * `a`), in `extReaders` of each external read; each registration is journaled so an abort removes it.
 * @param form - The form; adds to `extReaders` (creating a set on the first reader) and appends one journal entry per
 *   registration.
 * @param T - The instantiated template.
 * @param map - The instance map `instantiate` built: local index to occurrence id, externals after `T.count`.
 */
export function registerExternalReaders(form: Form, T: Graph, map: number[]): void {
  const c = T.count;
  for (let i = 0; i < c; i++) {
    if (!T.formula[i] && T.kind[i] !== SELECTION) continue;
    const reads = T.reads[i];
    for (let j = 0; j < reads.length; j++)
      if (reads[j] >= c) for (const target of readExternalTargets(form, map[reads[j]])) {
        const set = (form.extReaders[target] ??= new Set());
        set.add(map[i]);
        journalCall(form, UNDO, () => set.delete(map[i]));
      }
  }
}
