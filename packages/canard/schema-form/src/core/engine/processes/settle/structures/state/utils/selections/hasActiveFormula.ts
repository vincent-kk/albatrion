import type { Form } from '../../types/form';
import { readSelection } from './readSelection';

/**
 * Tell whether the selected row of a conditional formula has a derived rule.
 * @param form - The active form.
 * @param id - The mounted field with a compiled conditional formula.
 * @returns True if its current selection supplies the formula.
 */
export function hasActiveFormula(form: Form, id: number): boolean {
  return readSelection(form, id)?.derived !== undefined;
}
