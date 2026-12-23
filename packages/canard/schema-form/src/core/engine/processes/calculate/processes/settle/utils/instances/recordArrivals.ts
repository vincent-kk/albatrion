import type { State } from '../../../../structures/state/types/state';

/**
 * Note which row stood at the position every row of an edited array moves to, before the edit. A form without
 * conditions has one layout for every row and notes nothing.
 * @param state - The state before the rows move; `arrivals` gains them.
 * @param array - The edited array.
 * @param from - The first position that moves.
 * @param shift - How far the rows move: 1 after an insertion, -1 after a removal.
 */
export function recordArrivals(
  state: State,
  array: number,
  from: number,
  shift: 1 | -1,
): void {
  if (!state.graph.hasConditions) return;
  const list = state.items[array]!;
  const count = state.members[array];
  for (let index = from; index < count; index++)
    state.work.arrivals.set(list[index], {
      occupant: index + shift < count ? list[index + shift] : undefined,
      isNew: false,
    });
}
