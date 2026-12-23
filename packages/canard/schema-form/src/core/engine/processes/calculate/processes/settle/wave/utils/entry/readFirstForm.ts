import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { State } from '../../../../../structures/state/types/state';
import { listFirstLayout } from './firstReading/listFirstLayout';
import { projectLayout } from './firstReading/projectLayout';

/** The form as the conditions of an input first read it. */
export interface FirstForm {
  readonly view: FormReading;
  /**
   * Show a decision in the view as it is made: conditions read each other, and a decision belongs to no layout.
   * @param id - The condition just decided.
   */
  readonly showDecision: (id: number) => void;
  /** The conditions that see the view differ from the form. They are decided again once the layout has followed. */
  readonly readers: ReadonlySet<number>;
}

/**
 * Read the form an input's conditions decide on first, when the input added rows to an array or moved them. The form
 * itself is not touched: where the first layout differs from it, a copy of its liveness and values shows the difference.
 * @param state - The published state after the input was installed; empties `arrivals` and `retired`.
 * @returns The view with the conditions that read the difference, or undefined when the form is what they first read.
 */
export function readFirstForm(state: State): FirstForm | undefined {
  const { arrivals, retired } = state.work;
  if (arrivals.size === 0) return undefined;
  const layout = listFirstLayout(state);
  arrivals.clear();
  retired.clear();
  return layout.size === 0 ? undefined : projectLayout(state, layout);
}
