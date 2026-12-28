import type { FormReading } from '../../../../../structures/state/types/formReading';
import type { ReadDecision } from '../../../../../structures/state/types/readDecision';

/**
 * Read the decisions a form has now.
 * @param form - The form.
 * @returns The reader, for a division by the declarations in effect.
 */
export function readDecided(form: FormReading): ReadDecision {
  return (id) => form.solved[id];
}
