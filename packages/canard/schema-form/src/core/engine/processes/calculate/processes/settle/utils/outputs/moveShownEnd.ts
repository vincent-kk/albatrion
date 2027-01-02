import type { State } from '../../../../structures/state/types/state';
import { trimsOutput } from '../../../../structures/state/utils/readings/trimsOutput';
import { readShownEnd } from './readShownEnd';

/**
 * Let the end that the handlers saw last follow the rows of a list when one of them goes, so that the rows behind it stay
 * the ones that were hidden (`InjectionState.ends`). A row that comes needs none: every hidden row stays behind the noted end.
 * @param state - The state after the operation began and before the form follows the edit; `ends` may gain the list.
 * @param list - A list that loses one row.
 * @param index - The position of the row.
 */
export function moveShownEnd(
  state: State,
  list: number,
  index: number,
): void {
  if (!state.template[list].hidingLists?.has(state.local[list])) return;
  if (!trimsOutput(state, list)) return;
  const end = readShownEnd(state, list);
  state.injections!.ends.set(list, index < end ? end - 1 : end);
}
