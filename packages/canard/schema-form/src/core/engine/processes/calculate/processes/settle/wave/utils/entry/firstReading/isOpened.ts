import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { isSelectedFacts } from '../../../../../../structures/state/utils/selections/isSelectedFacts';
import type { Layout } from './listFirstLayout';

/**
 * Tell whether a container shows in a layout with types that let it have something below it.
 * @param state - The state; read only.
 * @param id - The container.
 * @param layout - The layout so far; what it does not hold shows as it does now.
 * @returns Whether a field below it can show.
 */
export function isOpened(state: State, id: number, layout: Layout): boolean {
  if ((layout.get(id) ?? state.live[id]) !== true) return false;
  const plan = state.selectionAt[id];
  const facts = plan && layout.get(state.instanceMap[id][plan.occurrence]);
  return !excludesContainer(
    state,
    id,
    isSelectedFacts(facts) ? facts : undefined,
  );
}
