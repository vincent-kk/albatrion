import type { State } from '../../../../structures/state/types/state';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import { setGiven } from '../../utils/install/setGiven';

/**
 * Replace the load data of a form, which a reset reads. The form was given data when there is any.
 * @param state - The form; replaces `loadData` of the state and of its snapshot.
 * @param value - The data as the caller supplied it, copied here.
 */
export function setLoadData(state: State, value: unknown): void {
  state.loadData = copyLoadData(value);
  state.snapshot.loadData = state.loadData;
  setGiven(state, value !== undefined);
}
