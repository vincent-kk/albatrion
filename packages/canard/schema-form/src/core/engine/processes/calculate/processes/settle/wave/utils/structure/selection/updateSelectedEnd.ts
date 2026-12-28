import type { State } from '../../../../../../structures/state/types/state';
import { readEndBefore } from '../../../../utils/outputs/readEndBefore';

/**
 * Note how many rows a list showed the handlers last when its new selection starts or stops leaving the empty end out, so
 * that the next wave asks the handlers of the rows in between (`observeEnd`). Afterwards nothing tells which end it had.
 * @param state - The state of a form with handlers in the layout step; `ends` and `trimmedLists` may gain the list.
 * @param list - The live list; one below which no handler lies is left alone.
 * @param didTrim - Whether it left its empty end out before the step.
 */
export function updateSelectedEnd(
  state: State,
  list: number,
  didTrim: boolean,
): void {
  if (!state.template[list].injectionReach?.has(state.local[list])) return;
  const { trimmedLists, ends } = state.injections!;
  trimmedLists.add(list);
  if (ends.has(list)) return;
  const former = state.formerOutputs.get(list) ?? {
    twin: state.twin[list],
    places: undefined,
    end: undefined,
  };
  ends.set(list, didTrim ? readEndBefore(state, list, former) : Infinity);
}
