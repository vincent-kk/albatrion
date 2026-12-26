import type { State } from '../../../../structures/state/types/state';

/**
 * Note which row stood at the position every row of an edited array moves to, before the edit. Rows that all have the
 * same layout read the same wherever they stand, so nothing is noted for them.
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
  const template = state.template[array];
  const local = state.local[array];
  if (
    !template.prefix[local] &&
    !template.template[local]?.layoutChoices!.length
  )
    return;
  const list = state.items[array]!;
  const count = state.members[array];
  for (let index = from; index < count; index++)
    state.work.arrivals.set(list[index], {
      occupant: index + shift < count ? list[index + shift] : undefined,
      isNew: false,
    });
}
