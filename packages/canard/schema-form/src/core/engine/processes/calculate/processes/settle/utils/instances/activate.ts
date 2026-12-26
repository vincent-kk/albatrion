import {
  FLAG,
  GATE,
  SELECTION,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';

/**
 * Queue every condition, selection and presentation rule of a new instance, so each is decided with it. A formula
 * waits until its field is live.
 *
 * @param state - the mounted form; enqueues occurrences.
 * @param graph - the template the instance was made from.
 * @param map - the instance's map from template local index to occurrence id, as returned by `instantiate`.
 */
export function activate(state: State, graph: Graph, map: number[]) {
  for (let local = 0; local < graph.count; local++) {
    const kind = graph.kind[local];
    if (
      kind === GATE ||
      kind === SELECTION ||
      (kind === FLAG && graph.formula[local])
    )
      enqueue(state, map[local]);
  }
}
