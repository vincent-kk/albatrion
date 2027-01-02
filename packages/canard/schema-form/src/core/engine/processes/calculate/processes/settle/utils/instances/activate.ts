import {
  GATE,
  SELECTION,
} from '../../../../structures/graph/constants/occurrenceKinds';
import type { Graph } from '../../../../structures/graph/types/graph';
import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../queue/enqueue';

/**
 * Queue every condition and selection of a new instance, so each is decided with it. A formula and a presentation rule
 * wait until their field is live (`recordFlip`).
 *
 * @param state - the mounted form; enqueues occurrences.
 * @param graph - the template the instance was made from.
 * @param map - the instance's map from template local index to occurrence id, as returned by `instantiate`.
 */
export function activate(state: State, graph: Graph, map: number[]) {
  for (let local = 0; local < graph.count; local++) {
    const kind = graph.kind[local];
    if (kind === GATE || kind === SELECTION) enqueue(state, map[local]);
  }
}
