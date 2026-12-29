import { SELECTION } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../structures/state/types/state';
import type { Graph } from '../../../../../../structures/graph/types/graph';
import { requireOutputs } from '../../../outputs/requireOutputs';
import { toggleReader } from '../../../readers/toggleReader';
import { readExternalTargets } from '../../readExternalTargets';

/**
 * Register the formulas of a new instance as readers of the enclosing occurrences they read,
 * in `extReaders` of each external read; each registration is journaled so an abort removes it. What nothing has read so
 * far joins the next publication.
 * @param state - The state; adds to `extReaders` (creating a set on the first reader) and appends one journal entry per
 *   registration.
 * @param graph - The instantiated template.
 * @param map - The instance map `instantiate` built: local index to occurrence id, externals after `graph.count`.
 */
export function registerExternalReaders(state: State, graph: Graph, map: number[]): void {
  const templateCount = graph.count;
  for (let index = 0; index < templateCount; index++) {
    if (!graph.formula[index] && graph.kind[index] !== SELECTION) continue;
    const reads = graph.reads[index];
    for (let readIndex = 0; readIndex < reads.length; readIndex++)
      if (reads[readIndex] >= templateCount) for (const target of readExternalTargets(state, map, reads[readIndex])) {
        requireOutputs(state, target);
        toggleReader(state, target, map[index], true);
      }
  }
}
