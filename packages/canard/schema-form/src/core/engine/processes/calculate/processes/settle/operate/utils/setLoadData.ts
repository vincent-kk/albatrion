import type { State } from '../../../../structures/state/types/state';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';

/**
 * Replace the load data of a form, which a reset reads and which tells whether the form was ever given data (`hasOwnReading`).
 * The conditions read the form through its snapshot, so that one gets the same.
 * @param state - The form; replaces `loadData` of the state and of its snapshot.
 * @param value - The data as the caller supplied it, copied here.
 */
export function setLoadData(state: State, value: unknown): void {
  state.loadData = copyLoadData(value);
  state.snapshot.loadData = state.loadData;
}
