import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { matchesContainerKind } from '../../../../../../structures/state/utils/readings/matchesContainerKind';
import { isDeepSame } from '../../../../../../structures/state/utils/values/isDeepSame';
import { readAs } from '../../../../../../structures/state/utils/values/readAs';
import { markChanged } from '../../../../utils/cells/markChanged';
import { touchChildren } from '../../../../utils/queue/touchChildren';

/**
 * Read a container that holds a value of another kind again when its new selection reads that value otherwise, or starts or
 * stops taking it: only a value it takes is its own and hides its children.
 * @param state - The state in the layout step; queues the children.
 * @param next - The live container.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedContainer(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  const source = state.stored[state.slot[next]];
  if (
    matchesContainerKind(state.kind[next], source) ||
    isDeepSame(readAs(before.accept, source), readAs(after.accept, source))
  )
    return;
  markChanged(state, next);
  touchChildren(state, next);
}
