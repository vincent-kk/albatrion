import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';

/**
 * End the continuation of the fields of a moved row that neither the first layout nor the first layout step shows: they
 * appear anew later. The rows of a list wait for their own step, so for them the first layout tells.
 * @param state - The state after the first layout step; shortens `carried`, which has lost the fields that step showed.
 * @param form - The form the conditions read first.
 */
export function dropHiddenCarried(state: State, form: FormReading): void {
  const { carried } = state.work;
  for (const slot of carried)
    if (findLiveTwin(form, slot) < 0) carried.delete(slot);
}
