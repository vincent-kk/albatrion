import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { markChanged } from '../../../../utils/cells/markChanged';
import { enqueueReaders } from '../../../../utils/queue/enqueueReaders';
import { updateSelectedEnd } from './updateSelectedEnd';

/**
 * Publish the parent of a live field again when the field's new selection states other output options: the field
 * keeps its value, but its parent, its handler and what reads the field can see another one, and the last
 * items of an array can leave its output or return.
 * @param state - The state in the layout step.
 * @param next - The live field.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedOutput(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  if (
    before.omitEmpty === after.omitEmpty &&
    before.omitTrailingEmpty === after.omitTrailingEmpty
  )
    return;
  if (state.parent[next] >= 0) markChanged(state, state.parent[next]);
  if (state.template[next].injectionRules?.has(state.local[next]))
    state.work.handlerQueue.add(next);
  enqueueReaders(state, next);
  if (before.omitTrailingEmpty === after.omitTrailingEmpty) return;
  if (state.injections)
    updateSelectedEnd(state, next, before.omitTrailingEmpty === true);
  if (state.readingCandidates)
    for (const item of state.items[next] ?? [])
      state.readingCandidates.add(item);
}
