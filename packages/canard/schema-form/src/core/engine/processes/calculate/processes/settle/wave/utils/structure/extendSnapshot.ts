import { CELL } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { copyOccurrence } from '../../../utils/snapshot/copyOccurrence';
import { readCell } from '../publish/readCell';
import { renewSnapshot } from './extendSnapshot/renewSnapshot';

/**
 * Supply the initial readings of an instance that appears during a layout step.
 * @param state - Its snapshot still holds the existing shell and outputs offered before this step.
 * @param map - Coordinates of the newly installed row or property region.
 * @param first - Zero for a row. A region begins below its property, which stands at zero.
 */
export function extendSnapshot(state: State, map: readonly number[], first: 0 | 1): void {
  const { newlyReadContainers } = state.work;
  if (newlyReadContainers.size > 0) newlyReadContainers.takeEach(state, renewSnapshot, undefined);
  const graph = state.contentTemplate[map[0]];
  for (let local = first; local < graph.count; local++) {
    copyOccurrence(state, map[local]);
    if (graph.kind[local] === CELL)
      state.snapshot.solved[map[local]] = readCell(state.snapshot, map[local]);
  }
}
