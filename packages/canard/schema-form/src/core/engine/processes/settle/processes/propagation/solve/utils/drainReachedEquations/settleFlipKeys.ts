import type { Form } from '../../../../../structures/state/types/form';
import { journalWrite } from '../../../utils/journal/journalWrite';

/**
 * Apply the completed Solve's lifetimes to persistent evaluation keys.
 * @param form - The form after all reached equations have drained.
 */
export function settleFlipKeys(form: Form): void {
  // MODEL 208: keys change only at the end of a Solve.
  const flips = form.solveFlips;
  for (let flipIndex = 0; flipIndex < flips.length; flipIndex++) {
    const id = flips[flipIndex];
    if (form.live[id]) form.inLAt[id] = form.operation;
    else if (form.key[id] !== undefined) {
      journalWrite(form, form.key, id, form.key[id]);
      form.key[id] = undefined;
    }
  }
  flips.length = 0;
}
