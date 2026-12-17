import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import { UNDO } from '../../../../constants/journalKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { journalCall } from '../../../journal/journalCall';
import { readExternalTargets } from '../../readExternalTargets';

/**
 * Register the formulas of a new instance as readers of the enclosing occurrences they read (MODEL line 212: `b` reads
 * `a`), in `extReaders` of each external read; each registration is journaled so an abort removes it.
 * @param state - The state; adds to `extReaders` (creating a set on the first reader) and appends one journal entry per
 *   registration.
 * @param graph - The instantiated template.
 * @param map - The instance map `instantiate` built: local index to occurrence id, externals after `T.count`.
 */
export function registerExternalReaders(state: State, graph: Graph, map: number[]): void {
  const templateCount = graph.count;
  for (let index = 0; index < templateCount; index++) {
    if (!graph.formula[index] && graph.kind[index] !== SELECTION) continue;
    const reads = graph.reads[index];
    for (let readIndex = 0; readIndex < reads.length; readIndex++)
      if (reads[readIndex] >= templateCount) for (const target of readExternalTargets(state, map[reads[readIndex]])) {
        const set = (state.extReaders[target] ??= new Set());
        set.add(map[index]);
        journalCall(state, UNDO, () => set.delete(map[index]));
      }
  }
}
