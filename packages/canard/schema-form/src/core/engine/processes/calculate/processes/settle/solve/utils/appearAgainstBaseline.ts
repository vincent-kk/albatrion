import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { enqueue } from '../../utils/queue/enqueue';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Marks the fields that appear in this operation against the baseline x0 (MODEL 345, 84). Flips carried from an
 * operation whose checkpoint was diagnostic are judged against x0: a field live now and not live in x0 appears in
 * this operation unless it already did.
 * Journals `appearedAt`, adds default candidates to `appeared`, and for a derived field forces its next evaluation
 * (`forcedAt`) and queues it.
 * @param state - The mounted state; its carried `flipped` list, `wasLive` and `baseFlipAt` are read.
 */
export function appearAgainstBaseline(state: State) {
  const op = state.operation;
  for (const id of state.flipped) {
    if (
      state.baseFlipAt[id] === op ||
      !state.live[id] ||
      state.wasLive[id] ||
      state.appearedAt[id] === op
    )
      continue;
    journalWrite(state, state.appearedAt, id, state.appearedAt[id]);
    state.appearedAt[id] = op;
    const graph = state.template[id];
    const local = state.local[id];
    if (graph.defaultFields?.has(local)) state.appeared.push(id);
    if (state.kind[id] === LEAF && graph.formula[local]) {
      state.forcedAt[id] = state.revision;
      enqueue(state, id);
    }
  }
}
