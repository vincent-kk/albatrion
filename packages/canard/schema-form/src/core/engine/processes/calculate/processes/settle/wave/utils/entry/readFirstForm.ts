import type { State } from '../../../../../structures/state/types/state';
import type { FormCopy } from './firstReading/copyForm';
import { listFirstLayout } from './firstReading/listFirstLayout';
import { projectLayout } from './firstReading/projectLayout';

/**
 * Read the form an input's conditions decide on first, when the input added rows to an array or moved them. The form
 * itself is not touched: where the first layout differs from it, a copy shows the difference.
 * @param state - The published state after the input was installed; empties `arrivals` and `retired` and queues the
 *   conditions that read the difference.
 * @returns The copy, or undefined when the form is what they first read.
 */
export function readFirstForm(state: State): FormCopy | undefined {
  const { arrivals, retired } = state.work;
  if (arrivals.size === 0) return undefined;
  const layout = listFirstLayout(state);
  arrivals.clear();
  retired.clear();
  return layout.size === 0 ? undefined : projectLayout(state, layout);
}
